"use server";

import crypto from "crypto";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { HOLD_WINDOW_HOURS } from "@/lib/pricing";
import { createAutoRefund } from "@/lib/server/refunds";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { notify, sellerUserId } from "@/lib/server/notify";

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
  return { admin, booking, e: t.booking.errors } as const;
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
    .update({ status: "declined", cancelled_at: new Date().toISOString(), cancelled_by: "seller" })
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
  const check = await checkPin(admin, bookingId, "start", pin);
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
  const check = await checkPin(admin, bookingId, "end", pin);
  if (check.error) return { error: check.error };

  const now = new Date();
  // Complete the booking (only once, even if the button is pressed twice).
  const { data: completed } = await admin
    .from("bookings")
    .update({ status: "completed", completed_at: now.toISOString() })
    .eq("id", bookingId)
    .eq("status", "in_progress")
    .select("id");
  if (!completed?.length) return { ok: true };

  // Release escrow on the payment.
  await admin
    .from("payments")
    .update({ escrow_status: "released", released_at: now.toISOString() })
    .eq("booking_id", bookingId);

  // Credit the seller's wallet, held until the dispute window closes.
  const availableAt = new Date(
    now.getTime() + HOLD_WINDOW_HOURS * 3600 * 1000,
  ).toISOString();
  await admin.from("wallet_entries").insert({
    seller_id: booking.seller_id,
    booking_id: bookingId,
    type: "earning",
    amount: Number(booking.seller_net ?? 0),
    status: "pending",
    available_at: availableAt,
    note: "Job completed",
  });

  // Job counters shown on profiles and ads.
  const { data: counts } = await admin
    .from("seller_profiles")
    .select("total_bookings")
    .eq("id", booking.seller_id as string)
    .maybeSingle();
  await admin
    .from("seller_profiles")
    .update({ total_bookings: Number(counts?.total_bookings ?? 0) + 1 })
    .eq("id", booking.seller_id as string);
  const { data: svc } = await admin
    .from("services")
    .select("total_bookings")
    .eq("id", booking.service_id as string)
    .maybeSingle();
  await admin
    .from("services")
    .update({ total_bookings: Number(svc?.total_bookings ?? 0) + 1 })
    .eq("id", booking.service_id as string);

  await notify(booking.buyer_id as string, "job_completed", { bookingId });
  await notify(await sellerUserId(booking.seller_id as string), "job_completed_seller", {
    bookingId,
    data: { amount: Number(booking.seller_net ?? 0) },
    link: "/earnings",
  });

  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/earnings");
  return { ok: true };
}
