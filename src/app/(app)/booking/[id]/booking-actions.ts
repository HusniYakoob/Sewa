"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { isUuid } from "@/lib/server/guards";
import { getDictionary, getLocale } from "@/i18n/server";
import { notify, sellerUserId, sendSoon } from "@/lib/server/notify";
import { bookingRpcError, type RpcResult } from "./rpc-result";
import { textProblem } from "@/lib/server/content-check";

export interface ActionState {
  error?: string;
  ok?: boolean;
}

/**
 * Cancel a booking. The caller must be signed in; cancel_booking() in the
 * database checks they are a party to it and applies the rules:
 *   - Not paid yet: the request simply closes.
 *   - Paid, seller has not accepted: the buyer may withdraw for a full refund.
 *   - Buyer cancels an accepted booking: free more than 24 hours before,
 *     25% within 24 hours, 50% under 2 hours or after the seller arrived, and
 *     always free when the seller is late. A fee is shared like a normal job.
 *   - Seller cancels after accepting: full refund to the buyer and a strike.
 */
export async function cancelBooking(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  const reasonProblem = await textProblem([reason]);
  if (reasonProblem) return { error: reasonProblem };
  return runBookingRpc(bookingId, "cancel_booking", (userId) => ({
    p_booking: bookingId,
    p_user: userId,
    p_reason: reason || null,
  }));
}

/**
 * Buyer: the provider did not come. Allowed 30 minutes after the time (or the
 * new time they gave). Full refund, a strike for the provider, no fee.
 */
export async function providerDidNotCome(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  return runBookingRpc(
    bookingId,
    "provider_no_show",
    (userId) => ({ p_booking: bookingId, p_by: "buyer", p_user: userId }),
    "noShow",
  );
}

/** Buyer: the work is done. Closes a started job when the End PIN was not used. */
export async function confirmJobDone(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  return runBookingRpc(bookingId, "complete_booking", (userId) => ({
    p_booking: bookingId,
    p_by: "buyer",
    p_user: userId,
  }));
}

/** Either party answers the other's request for a new time. */
export async function answerTimeChange(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const accept = formData.get("answer") === "accept";
  return runBookingRpc(bookingId, "answer_time_change", (userId) => ({
    p_booking: bookingId,
    p_user: userId,
    p_accept: accept,
  }));
}

/**
 * Call one of the booking functions in the database as the signed-in person.
 * The functions run with the service role and check who may do what, so the
 * caller's id comes from their session, never from the form.
 */
async function runBookingRpc(
  bookingId: string,
  fn: string,
  args: (userId: string) => Record<string, unknown>,
  context: "noShow" | "absent" | "other" = "other",
): Promise<ActionState> {
  const t = await getDictionary();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!isUuid(bookingId)) return { error: t.booking.errors.notFound };
  if (!(await allow(`booking:${user.id}`, 30, 3600))) return { error: await tooMany() };

  const { data, error } = await createAdminClient().rpc(fn, args(user.id));
  if (error) return { error: t.common.genericError };
  const res = (data ?? {}) as RpcResult;
  if (res.error) return { error: bookingRpcError(res.error, t, await getLocale(), res, context) };

  sendSoon();
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/bookings");
  return { ok: true };
}

/** Buyer reports a problem with a completed job and asks for a refund (a dispute). */
export async function requestRefund(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const reasonRaw = String(formData.get("reason") ?? "other");
  const reason = ["quality", "incomplete", "no_show", "other"].includes(reasonRaw) ? reasonRaw : "other";
  const explanation = String(formData.get("explanation") ?? "").trim().slice(0, 2000);
  const t = await getDictionary();
  const e = t.booking.errors;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`dispute:${user.id}`, 5, 86400))) return { error: await tooMany() };

  const { data: bRow } = await supabase
    .from("bookings")
    .select("id, status, total_charged, buyer_id, completed_at, cancelled_at, cancellation_fee, outcome")
    .eq("id", bookingId)
    .maybeSingle();
  const booking = bRow as {
    id: string;
    status: string;
    total_charged: number;
    buyer_id: string;
    completed_at: string | null;
    cancelled_at: string | null;
    cancellation_fee: number | null;
    outcome: string | null;
  } | null;
  if (!booking || booking.buyer_id !== user.id) return { error: e.refundCompletedOnly };
  // A finished job, or the 50% fee kept when the provider said the customer
  // was not there. Either is disputed while the seller's share is still held.
  const absent = booking.status === "cancelled" && booking.outcome === "customer_absent";
  if (booking.status !== "completed" && !absent) {
    return { error: booking.status === "cancelled" ? e.refundAbsentOnly : e.refundCompletedOnly };
  }
  const endedAt = absent ? booking.cancelled_at : booking.completed_at;
  const holdEnds = endedAt ? new Date(endedAt).getTime() + 72 * 3600_000 : 0;
  if (Date.now() > holdEnds) {
    return { error: e.refundTooLate };
  }
  const admin = createAdminClient();
  const { data: pay } = await admin
    .from("payments")
    .select("id, amount")
    .eq("booking_id", bookingId)
    .eq("status", "succeeded")
    .is("charge_id", null)
    .maybeSingle();
  if (!pay) return { error: e.paymentNotFound };

  // A refund goes back through the payment it came from, so it can be no more
  // than what that payment still holds: an hourly job may already have had
  // unused time returned from it.
  const { data: earlier } = await admin
    .from("refunds")
    .select("amount")
    .eq("payment_id", pay.id)
    .neq("status", "rejected");
  const left =
    Number(pay.amount) - ((earlier ?? []) as { amount: number }[]).reduce((n, r) => n + Number(r.amount), 0);
  const disputed = Math.round(
    Math.min(absent ? Number(booking.cancellation_fee ?? 0) : Number(booking.total_charged), left) * 100,
  ) / 100;
  if (!(disputed > 0)) return { error: e.refundCompletedOnly };

  const { error } = await admin.from("refunds").insert({
    payment_id: pay.id,
    booking_id: bookingId,
    requester_id: user.id,
    amount: disputed,
    reason,
    explanation: explanation || null,
    status: "pending",
    refund_method: "original",
    kind: "dispute",
  });
  if (error) return { error: e.alreadyReported };
  await admin.from("bookings").update({ status: "disputed" }).eq("id", bookingId).eq("status", booking.status);
  const { data: sellerRow } = await admin.from("bookings").select("seller_id").eq("id", bookingId).maybeSingle();
  await notify(await sellerUserId(sellerRow?.seller_id), "dispute_opened", { bookingId });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

/**
 * Buyer: change the notes for the provider (gate code, parking, pets) until
 * they arrive. Phone numbers stay out, like when booking.
 */
export async function updateBookingNotes(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const notes = String(formData.get("notes") ?? "").trim();
  const t = await getDictionary();
  if (!isUuid(bookingId)) return { error: t.common.genericError };
  if (notes.length > 1000) return { error: t.booking.create.shorten };
  const problem = await textProblem([notes], { contacts: true });
  if (problem) return { error: problem };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`notes:${user.id}`, 20, 3600))) return { error: await tooMany() };

  // The service role writes the row, so this filter is the ownership check:
  // only the buyer's own booking, and only before the provider arrives.
  const admin = createAdminClient();
  const { data: rows } = await admin
    .from("bookings")
    .update({ notes: notes || null })
    .eq("id", bookingId)
    .eq("buyer_id", user.id)
    .in("status", ["pending", "accepted"])
    .select("id");
  if (!rows?.length) return { error: t.common.genericError };
  await admin
    .from("booking_events")
    .insert({ booking_id: bookingId, actor: "buyer", actor_id: user.id, kind: "notes_changed", data: {} });
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}
