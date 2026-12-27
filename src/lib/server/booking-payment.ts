import "server-only";
import crypto from "crypto";
import type { createAdminClient } from "@/lib/supabase/admin";
import { createAutoRefund } from "@/lib/server/refunds";
import { REQUEST_WINDOW_HOURS } from "@/lib/pricing";
import { notify, sellerUserId } from "@/lib/server/notify";
import { settleTaskPayment } from "@/lib/server/task-payments";

type Admin = ReturnType<typeof createAdminClient>;

function genPin(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export type BookingPaymentResult = {
  /** What happened, for the payment log. */
  event:
    | "booking_paid"
    | "task_booking_paid"
    | "already"
    | "credit_short_unpaid"
    | "unknown_order"
    | "amount_mismatch_booking"
    | "credit_short_refunded"
    | "late_payment_refunded"
    | "task_payment_refunded"
    | "payment_failed";
  paymentId: string | null;
  /** The booking is paid and with the provider (or accepted, for a task offer). */
  paid: boolean;
};

/**
 * Record a booking's payment and send it on: from the PayHere message (cash
 * is what came by card) or from Pay With Sewa Credit (cash 0). The database
 * takes the credit part and writes the payment in one step
 * (apply_booking_payment), so the credit is never taken without the payment.
 *
 * Then, as before credit existed: a booking from a task offer starts
 * accepted; any other booking gets its PINs and the provider has 24 hours
 * (or until the job time, if sooner) to answer. A request closed before the
 * payment arrived is refunded in full, and the credit part of that refund
 * goes back to the customer's credit by itself.
 */
export async function settleBookingPayment(
  admin: Admin,
  opts: { bookingId: string; cash: number; payhereId: string | null; method: string | null },
): Promise<BookingPaymentResult> {
  const { data: bookingRow } = await admin
    .from("bookings")
    .select("id, status, buyer_id, seller_id, total_charged, paid_at, scheduled_at, task_id, offer_id")
    .eq("id", opts.bookingId)
    .maybeSingle();
  const booking = bookingRow as {
    id: string;
    status: string;
    buyer_id: string;
    seller_id: string;
    total_charged: number;
    paid_at: string | null;
    scheduled_at: string;
    task_id: string | null;
    offer_id: string | null;
  } | null;
  if (!booking) return { event: "unknown_order", paymentId: null, paid: false };
  if (booking.paid_at) return { event: "already", paymentId: null, paid: false };

  const { data, error } = await admin.rpc("apply_booking_payment", {
    p_booking: booking.id,
    p_cash: opts.cash,
    p_payhere_id: opts.payhereId,
    p_method: opts.method,
  });
  const res = (data ?? {}) as {
    ok?: boolean;
    already?: boolean;
    error?: string;
    payment_id?: string;
    refund?: number;
    unpaid?: boolean;
  };
  if (error) return { event: "payment_failed", paymentId: null, paid: false };
  if (res.already) return { event: "already", paymentId: null, paid: false };
  if (res.error === "amount_mismatch") return { event: "amount_mismatch_booking", paymentId: null, paid: false };
  // Pay With Sewa Credit from a page that was out of date: nothing taken,
  // the booking stays open and the customer is told on the page.
  if (res.error === "credit_short" && res.unpaid) return { event: "credit_short_unpaid", paymentId: null, paid: false };
  if (res.error === "credit_short") {
    await notify(booking.buyer_id, "credit_short", {
      bookingId: booking.id,
      data: { amount: Number(res.refund ?? opts.cash) },
    });
    return { event: "credit_short_refunded", paymentId: res.payment_id ?? null, paid: false };
  }
  if (!res.ok) return { event: "payment_failed", paymentId: null, paid: false };
  const paymentId = res.payment_id ?? null;
  const now = new Date();

  // A booking from a task offer: the buyer chose this provider, so it starts
  // accepted. If the task or the offer has gone, the buyer gets it all back.
  if (booking.task_id) {
    const result = await settleTaskPayment(
      admin,
      { id: booking.id, task_id: booking.task_id, offer_id: booking.offer_id, seller_id: booking.seller_id },
      now.toISOString(),
    );
    if (result === "gone") {
      await admin
        .from("bookings")
        .update({
          status: "cancelled",
          cancelled_at: now.toISOString(),
          cancelled_by: "system",
          cancel_reason: "The offer was no longer open when the payment arrived.",
          cancellation_fee: 0,
          outcome: "withdrawn",
          paid_at: now.toISOString(),
        })
        .eq("id", booking.id)
        .eq("status", "pending");
      await createAutoRefund(admin, {
        bookingId: booking.id,
        buyerId: booking.buyer_id,
        amount: Number(booking.total_charged),
        kind: "late_payment",
        explanation: "Automatic full refund: the offer was no longer open when the payment arrived.",
      });
      return { event: "task_payment_refunded", paymentId, paid: false };
    }
    await admin.from("booking_pins").upsert(
      { booking_id: booking.id, start_pin: genPin(), end_pin: genPin() },
      { onConflict: "booking_id", ignoreDuplicates: true },
    );
    return { event: "task_booking_paid", paymentId, paid: true };
  }

  // The seller answers within 24 hours, or before the job time if sooner.
  const deadline = Math.min(
    now.getTime() + REQUEST_WINDOW_HOURS * 3600 * 1000,
    new Date(booking.scheduled_at).getTime(),
  );
  const { data: claimed } = await admin
    .from("bookings")
    .update({ paid_at: now.toISOString(), request_expires_at: new Date(deadline).toISOString() })
    .eq("id", booking.id)
    .eq("status", "pending")
    .is("paid_at", null)
    .select("id");

  if (!claimed?.length) {
    // The request was closed before the payment arrived (for example it was
    // withdrawn or expired): the buyer gets everything back.
    await createAutoRefund(admin, {
      bookingId: booking.id,
      buyerId: booking.buyer_id,
      amount: Number(booking.total_charged),
      kind: "late_payment",
      explanation: "Automatic full refund: the payment arrived after the request had closed.",
    });
    return { event: "late_payment_refunded", paymentId, paid: false };
  }

  await admin.from("booking_pins").upsert(
    { booking_id: booking.id, start_pin: genPin(), end_pin: genPin() },
    { onConflict: "booking_id", ignoreDuplicates: true },
  );
  await notify(await sellerUserId(booking.seller_id), "booking_request", { bookingId: booking.id });
  return { event: "booking_paid", paymentId, paid: true };
}
