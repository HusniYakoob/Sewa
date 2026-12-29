"use server";

import { spotFromForm, type Spot } from "@/lib/geo";
import crypto from "crypto";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAutoRefund } from "@/lib/server/refunds";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { cleanImage } from "@/lib/server/images";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { notify, sendSoon } from "@/lib/server/notify";
import { bookingRpcError, type RpcResult } from "./rpc-result";

export interface JobState {
  error?: string;
  ok?: boolean;
}

const LOCK_MINUTES = 15;
const MAX_ATTEMPTS = 3;

/**
 * Confirm the caller is the seller who owns this booking, then return an admin
 * client and the booking. The admin client bypasses RLS, so this ownership
 * check is the security boundary — never skip it.
 */
async function requireSellerBooking(bookingId: string) {
  const t = await getDictionary();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };

  const { data: sp } = await supabase
    .from("seller_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  const sellerId = (sp as { id: string } | null)?.id;
  if (!sellerId) return { error: t.booking.errors.noSellerProfile };

  const admin = createAdminClient();
  const { data: b } = await admin
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .maybeSingle();
  const booking = b as Record<string, unknown> | null;
  if (!booking || booking.seller_id !== sellerId) {
    return { error: t.booking.errors.notYourJob };
  }
  return { admin, booking, e: t.booking.errors, userId: user.id } as const;
}

/**
 * Seller accepts a paid request within its 24-hour window. The booking is
 * confirmed and the buyer's contact details become visible to the seller.
 */
export async function approveBookingRequest(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking, e } = res;
  if (booking.status !== "pending" || !booking.paid_at) {
    return { error: e.alreadyAnswered };
  }
  if (booking.request_expires_at && new Date(booking.request_expires_at as string) <= new Date()) {
    return { error: e.requestExpired };
  }
  const { data: sp } = await admin
    .from("seller_profiles")
    .select("suspended")
    .eq("id", booking.seller_id as string)
    .maybeSingle();
  if (sp?.suspended) return { error: e.accountPaused };
  const now = new Date().toISOString();
  const { data: done } = await admin
    .from("bookings")
    .update({ status: "accepted", accepted_at: now, seller_approved_at: now })
    .eq("id", bookingId)
    .eq("status", "pending")
    .not("paid_at", "is", null)
    .select("id");
  if (!done?.length) return { error: e.alreadyAnswered };
  await notify(booking.buyer_id as string, "booking_accepted", { bookingId });
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/bookings");
  return { ok: true };
}

/** Seller declines a paid request. The buyer is refunded in full; no strike. */
export async function declineBookingRequest(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking, e } = res;
  if (booking.status !== "pending" || !booking.paid_at) {
    return { error: e.alreadyAnswered };
  }
  const { data: done } = await admin
    .from("bookings")
    .update({
      status: "declined",
      cancelled_at: new Date().toISOString(),
      cancelled_by: "seller",
      outcome: "declined",
    })
    .eq("id", bookingId)
    .eq("status", "pending")
    .select("id");
  if (!done?.length) return { error: e.alreadyAnswered };
  await createAutoRefund(admin, {
    bookingId,
    buyerId: booking.buyer_id as string,
    amount: Number(booking.total_charged),
    kind: "decline",
    explanation: "Automatic full refund: the provider declined the request.",
  });
  await notify(booking.buyer_id as string, "booking_declined", { bookingId, link: "/bookings" });
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/bookings");
  return { ok: true };
}

/** Seller marks they have arrived on site (enables the full cancellation cut). */
export async function markArrived(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking, e } = res;

  if (booking.status !== "accepted") {
    return { error: e.arrivedOnlyConfirmed };
  }
  await admin
    .from("bookings")
    .update({ status: "arrived", arrived_at: new Date().toISOString() })
    .eq("id", bookingId);
  await notify(booking.buyer_id as string, "seller_arrived", { bookingId });
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

async function checkPin(
  admin: ReturnType<typeof createAdminClient>,
  bookingId: string,
  which: "start" | "end",
  entered: string,
  spot: Spot | null = null,
): Promise<{ error?: string; ok?: boolean }> {
  const e = (await getDictionary()).booking.errors;
  const { data: row } = await admin
    .from("booking_pins")
    .select("*")
    .eq("booking_id", bookingId)
    .maybeSingle();
  const pins = row as Record<string, unknown> | null;
  if (!pins) return { error: e.pinsNotFound };
  if (!/^\d{6}$/.test(entered)) return { error: e.enterPin };
  if (!(await allow(`pin:${bookingId}`, 10, 3600))) return { error: await tooMany() };

  const lockedUntil = pins[`${which}_pin_locked_until`] as string | null;
  if (lockedUntil && new Date(lockedUntil) > new Date()) {
    return { error: e.pinLocked };
  }

  const actual = String(pins[`${which}_pin`] ?? "");
  if (!crypto.timingSafeEqual(Buffer.from(entered.padEnd(6)), Buffer.from(actual.padEnd(6)))) {
    const attempts = Number(pins[`${which}_pin_attempts`] ?? 0) + 1;
    const update: Record<string, unknown> = {
      [`${which}_pin_attempts`]: attempts,
    };
    if (attempts >= MAX_ATTEMPTS) {
      update[`${which}_pin_locked_until`] = new Date(
        Date.now() + LOCK_MINUTES * 60_000,
      ).toISOString();
    }
    await admin.from("booking_pins").update(update).eq("booking_id", bookingId);
    return {
      error:
        attempts >= MAX_ATTEMPTS
          ? fill(e.pinLockedFor, { minutes: LOCK_MINUTES, attempts: MAX_ATTEMPTS })
          : e.wrongPin,
    };
  }

  await admin
    .from("booking_pins")
    .update({
      [`${which}_pin_verified_at`]: new Date().toISOString(),
      [`${which}_pin_attempts`]: 0,
      [`${which}_pin_locked_until`]: null,
      // Where it was entered, when the seller's phone shared it.
      [`${which}_pin_lat`]: spot?.lat ?? null,
      [`${which}_pin_lng`]: spot?.lng ?? null,
      [`${which}_pin_accuracy`]: spot?.accuracy ?? null,
    })
    .eq("booking_id", bookingId);
  return { ok: true };
}

/** Verify the START PIN to begin the service. */
export async function verifyStartPin(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const pin = String(formData.get("pin") ?? "").trim();
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking, e } = res;

  if (booking.status !== "arrived") {
    return { error: e.markArrivedFirst };
  }
  const check = await checkPin(admin, bookingId, "start", pin, spotFromForm(formData));
  if (check.error) return { error: check.error };

  await admin
    .from("bookings")
    .update({ status: "in_progress", started_at: new Date().toISOString() })
    .eq("id", bookingId);
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

/** Verify the END PIN to complete the job and release the escrow. */
export async function verifyEndPin(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const pin = String(formData.get("pin") ?? "").trim();
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking, e } = res;

  if (booking.status !== "in_progress") {
    return { error: e.startFirst };
  }
  // More time or an extra waiting for the customer: the End PIN waits too,
  // before the PIN is used up.
  const { count: open } = await admin
    .from("booking_charges")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("status", "requested");
  if (open) return { error: e.chargeOpen };
  const check = await checkPin(admin, bookingId, "end", pin, spotFromForm(formData));
  if (check.error) return { error: check.error };

  // Completes once, even if the button is pressed twice: releases the
  // payment, holds the seller's share for 72 hours and tells both sides.
  const { data, error } = await admin.rpc("complete_booking", {
    p_booking: bookingId,
    p_by: "seller",
    p_user: res.userId,
  });
  const done = (data ?? {}) as RpcResult;
  if (error || done.error) {
    const t = await getDictionary();
    return { error: error ? t.common.genericError : bookingRpcError(done.error!, t, await getLocale(), done) };
  }
  sendSoon();
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/earnings");
  return { ok: true };
}

/**
 * Tell the customer you are running late, once, from 3 hours before the job
 * until 15 minutes after the time. It counts as a late mark, but far less
 * than not warning them: 3 marks in 90 days make a strike.
 */
export async function reportRunningLate(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const minutes = Number(formData.get("minutes"));
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const t = await getDictionary();
  if (![15, 30, 45, 60].includes(minutes)) return { error: t.booking.errors.lateNotNow };
  const { data, error } = await res.admin.rpc("report_running_late", {
    p_booking: bookingId,
    p_user: res.userId,
    p_minutes: minutes,
  });
  const out = (data ?? {}) as RpcResult;
  if (error) return { error: t.common.genericError };
  if (out.error) return { error: bookingRpcError(out.error, t, await getLocale(), out) };
  sendSoon();
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

/**
 * The seller arrived and waited 30 minutes, and the customer was not there.
 * The customer gets half back; the other half is shared like a normal job.
 */
export async function customerNotAvailable(
  _prev: JobState,
  formData: FormData,
): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const t = await getDictionary();
  const { data, error } = await res.admin.rpc("customer_not_available", {
    p_booking: bookingId,
    p_user: res.userId,
  });
  const out = (data ?? {}) as RpcResult;
  if (error) return { error: t.common.genericError };
  if (out.error) return { error: bookingRpcError(out.error, t, await getLocale(), out, "absent") };
  sendSoon();
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/bookings");
  revalidatePath("/earnings");
  return { ok: true };
}

/**
 * Seller, before arriving: tell the customer you have set off and when you
 * expect to get there. Once per booking; the customer gets a text.
 */
export async function markOnWay(_prev: JobState, formData: FormData): Promise<JobState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const minutes = Number(formData.get("minutes"));
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking } = res;
  const w = (await getDictionary()).booking.jobDay;
  if (![15, 30, 45, 60].includes(minutes)) return { error: w.onWayNotNow };
  if (booking.status !== "accepted" || booking.on_way_at) return { error: w.onWayNotNow };
  const eta = new Date(Date.now() + minutes * 60_000).toISOString();
  const { data: rows } = await admin
    .from("bookings")
    .update({ on_way_at: new Date().toISOString(), on_way_eta: eta })
    .eq("id", bookingId)
    .eq("status", "accepted")
    .is("on_way_at", null)
    .select("id");
  if (!rows?.length) return { error: w.onWayNotNow };
  await admin
    .from("booking_events")
    .insert({ booking_id: bookingId, actor: "seller", actor_id: res.userId, kind: "on_way", data: { eta } });
  await notify(booking.buyer_id as string, "seller_on_way", { bookingId, data: { eta } });
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

export interface JobPhotoState {
  error?: string;
  photo?: { id: string; url: string };
}

const JOB_PHOTO_BUCKET = "job-photos";

/**
 * Seller on the job: add a before photo (once arrived) or an after photo
 * (once started). The photo is cleaned like every upload and kept in a
 * private bucket; it is shown only through short-lived links.
 */
export async function addJobPhoto(formData: FormData): Promise<JobPhotoState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const stage = String(formData.get("stage") ?? "");
  const res = await requireSellerBooking(bookingId);
  if ("error" in res) return { error: res.error };
  const { admin, booking, userId } = res;
  const w = (await getDictionary()).booking.jobDay;
  if (stage !== "before" && stage !== "after") return { error: w.errPhoto };
  const allowed = stage === "before" ? ["arrived", "in_progress"] : ["in_progress"];
  if (!allowed.includes(booking.status as string)) return { error: w.errPhotoStep };
  if (!(await allow(`job-photo:${userId}`, 40, 3600))) return { error: await tooMany() };

  const { count } = await admin
    .from("booking_photos")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("stage", stage);
  if ((count ?? 0) >= 6) return { error: w.errPhotoFull };

  const img = await cleanImage(formData.get("file"), 1600);
  if (!img.ok) return { error: img.error };
  const path = `jobs/${bookingId}/${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await admin.storage
    .from(JOB_PHOTO_BUCKET)
    .upload(path, img.data, { contentType: "image/jpeg" });
  if (upErr) return { error: w.errPhoto };

  const { data: row, error } = await admin
    .from("booking_photos")
    .insert({ booking_id: bookingId, stage, path, uploaded_by: userId })
    .select("id")
    .single();
  if (error || !row) {
    await admin.storage.from(JOB_PHOTO_BUCKET).remove([path]);
    return { error: error?.code === "P0004" ? w.errPhotoFull : w.errPhoto };
  }
  const { data: signed } = await admin.storage.from(JOB_PHOTO_BUCKET).createSignedUrl(path, 3600);
  revalidatePath(`/booking/${bookingId}`);
  return { photo: { id: row.id as string, url: signed?.signedUrl ?? "" } };
}

/** Seller: take back a photo you added, while the job is still open. */
export async function removeJobPhoto(bookingId: string, photoId: string): Promise<JobPhotoState> {
  const res = await requireSellerBooking(String(bookingId));
  if ("error" in res) return { error: res.error };
  const { admin, booking, userId } = res;
  const w = (await getDictionary()).booking.jobDay;
  if (!["arrived", "in_progress"].includes(booking.status as string)) return { error: w.errPhotoStep };
  const { data } = await admin
    .from("booking_photos")
    .select("id, path")
    .eq("id", String(photoId))
    .eq("booking_id", bookingId)
    .eq("uploaded_by", userId)
    .maybeSingle();
  if (!data) return { error: w.errPhotoRemove };
  const { error } = await admin.from("booking_photos").delete().eq("id", data.id);
  if (error) return { error: w.errPhotoRemove };
  await admin.storage.from(JOB_PHOTO_BUCKET).remove([data.path as string]);
  revalidatePath(`/booking/${bookingId}`);
  return {};
}
