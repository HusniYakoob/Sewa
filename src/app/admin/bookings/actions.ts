"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid, round2 } from "@/lib/server/guards";
import { sendSoon } from "@/lib/server/notify";

/**
 * Console actions on one booking. Each one checks the caller is an admin,
 * asks for a typed word, runs the same database function the app uses (so
 * money and notices follow the same rules) and writes to the audit log.
 */

type Ctx = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;

async function ctxOrHome(): Promise<Ctx> {
  const ctx = await requireAdmin("bookings");
  if (!ctx) redirect("/home");
  return ctx;
}

function str(formData: FormData, key: string, max = 500): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function back(id: string, msg: string): never {
  redirect(`/admin/bookings/${id}?msg=${encodeURIComponent(msg)}`);
}

function typed(formData: FormData, word: string): boolean {
  return str(formData, "confirm", 20).toUpperCase() === word;
}

/** Plain words for the error codes the booking functions return. */
const ERRORS: Record<string, string> = {
  not_found: "Booking not found.",
  not_admin: "Only an admin can do this.",
  cannot_cancel: "This booking has already ended, so it cannot be cancelled.",
  reason_needed: "Write the reason. The customer and the provider see it.",
  not_started: "Only a booking that is confirmed, arrived or in progress can be marked done.",
  not_paid: "This booking was never paid, so it cannot be marked done.",
  not_now: "This only works on a confirmed booking before the provider arrives.",
};

function failed(id: string, code: string | undefined): never {
  back(id, ERRORS[code ?? ""] ?? "That did not work. Refresh the page and try again.");
}

export async function adminCompleteBooking(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "booking_id", 40);
  if (!isUuid(id)) redirect("/admin/bookings");
  const note = str(formData, "note");
  if (!typed(formData, "DONE")) back(id, "Type DONE to mark the job done.");

  const { data, error } = await ctx.admin.rpc("complete_booking", {
    p_booking: id,
    p_by: "admin",
    p_user: ctx.adminId,
  });
  const res = (data ?? {}) as { ok?: boolean; error?: string; already?: boolean };
  if (error || res.error) failed(id, res.error);
  if (note) {
    await ctx.admin.rpc("add_booking_event", {
      p_booking: id,
      p_actor: "admin",
      p_actor_id: ctx.adminId,
      p_kind: "note",
      p_data: { text: note },
    });
  }
  await audit(ctx.admin, ctx.adminId, "completed_booking", "booking", id, { note });
  sendSoon();
  revalidatePath(`/admin/bookings/${id}`);
  back(id, res.already ? "This job was already done." : "Marked done. The provider's share is held for 72 hours.");
}

export async function adminCancelBooking(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "booking_id", 40);
  if (!isUuid(id)) redirect("/admin/bookings");
  const reason = str(formData, "reason");
  const strike = formData.get("strike") === "on";
  const raw = str(formData, "refund", 20).replace(/,/g, "");
  const refund = Number(raw);
  if (!typed(formData, "CANCEL")) back(id, "Type CANCEL to cancel the booking.");
  if (raw === "" || !Number.isFinite(refund) || refund < 0) back(id, "Enter the refund amount, 0 or more.");

  const { data, error } = await ctx.admin.rpc("admin_cancel_booking", {
    p_booking: id,
    p_admin: ctx.adminId,
    p_refund: round2(refund),
    p_reason: reason,
    p_strike: strike,
  });
  const res = (data ?? {}) as { ok?: boolean; error?: string; refund?: number; fee?: number };
  if (error || res.error) failed(id, res.error);
  await audit(ctx.admin, ctx.adminId, "cancelled_booking", "booking", id, {
    changes: { refund: res.refund, kept: res.fee, strike },
    note: reason,
  });
  sendSoon();
  revalidatePath(`/admin/bookings/${id}`);
  back(id, "Cancelled. Any refund is now on the Refunds page to send in PayHere.");
}

export async function adminProviderNoShow(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "booking_id", 40);
  if (!isUuid(id)) redirect("/admin/bookings");
  if (!typed(formData, "NOSHOW")) back(id, "Type NOSHOW to close it as a no-show.");

  const { data, error } = await ctx.admin.rpc("provider_no_show", {
    p_booking: id,
    p_by: "admin",
    p_user: ctx.adminId,
  });
  const res = (data ?? {}) as { ok?: boolean; error?: string };
  if (error || res.error) failed(id, res.error);
  await audit(ctx.admin, ctx.adminId, "closed_no_show", "booking", id);
  sendSoon();
  revalidatePath(`/admin/bookings/${id}`);
  back(id, "Closed as a no-show. The full refund is on the Refunds page, and the provider has a strike.");
}

export async function adminAddNote(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "booking_id", 40);
  if (!isUuid(id)) redirect("/admin/bookings");
  const note = str(formData, "note");
  if (!note) back(id, "Write the note first.");
  const { error } = await ctx.admin.rpc("add_booking_event", {
    p_booking: id,
    p_actor: "admin",
    p_actor_id: ctx.adminId,
    p_kind: "note",
    p_data: { text: note },
  });
  if (error) back(id, "The note could not be saved. Try again.");
  await audit(ctx.admin, ctx.adminId, "noted_booking", "booking", id, { note });
  revalidatePath(`/admin/bookings/${id}`);
  back(id, "Note added to the timeline.");
}
