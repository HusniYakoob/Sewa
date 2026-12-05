import "server-only";
import type { AdminClient } from "./guards";
import type { RefundKind } from "@/lib/supabase/types";

/**
 * Record a refund that Sewa owes by its own rules (a decline, a cancellation,
 * an expired request, a payment that arrived too late). These need no review:
 * they are created as "approved", which puts them on the console's Refunds to
 * Send list until the money is sent back through PayHere and marked sent.
 * One refund per booking and kind, so a retry never doubles it.
 */
export async function createAutoRefund(
  admin: AdminClient,
  opts: {
    bookingId: string;
    buyerId: string;
    amount: number;
    kind: Exclude<RefundKind, "dispute">;
    explanation: string;
  },
): Promise<void> {
  if (opts.amount <= 0) return;
  const { data: pay } = await admin
    .from("payments")
    .select("id, amount")
    .eq("booking_id", opts.bookingId)
    .eq("status", "succeeded")
    .maybeSingle();
  const payment = pay as { id: string; amount: number } | null;
  if (!payment) return;
  await admin.from("refunds").upsert(
    {
      payment_id: payment.id,
      booking_id: opts.bookingId,
      requester_id: opts.buyerId,
      amount: opts.amount,
      reason: opts.kind === "expiry" ? "no_show" : "other",
      explanation: opts.explanation,
      status: "approved",
      refund_method: "original",
      kind: opts.kind,
      approved_at: new Date().toISOString(),
    },
    { onConflict: "booking_id,kind", ignoreDuplicates: true },
  );
  await admin
    .from("payments")
    .update({ escrow_status: "refunded" })
    .eq("id", payment.id);
}
