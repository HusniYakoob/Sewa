"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cancellationFee, HOLD_WINDOW_HOURS } from "@/lib/pricing";
import { createAutoRefund } from "@/lib/server/refunds";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { round2 } from "@/lib/server/guards";
import { getDictionary } from "@/i18n/server";
import { notify, sellerUserId } from "@/lib/server/notify";

export interface ActionState {
  error?: string;
  ok?: boolean;
}

const CANCELLABLE = ["pending", "accepted", "arrived"];

/**
 * Cancel a booking. Runs with the service role after confirming the caller is
 * a party to the booking. The rules (docs/PRODUCTION_PLAN.md):
 *   - Not paid yet: the request simply closes.
 *   - Paid, seller has not accepted: the buyer may withdraw for a full refund.
 *   - Buyer cancels an accepted booking: free more than 24 hours before,
 *     25% within 24 hours, 50% under 2 hours or after the seller arrived.
 *     The fee is shared like a normal job: the seller's usual share goes to
 *     the seller for the held slot, and Sewa keeps its usual share.
 *   - Seller cancels after accepting: full refund to the buyer and a strike.
 */
export async function cancelBooking(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  const t = await getDictionary();
  const e = t.booking.errors;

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
  const sellerId = (sp as { id: string } | null)?.id ?? null;

  const admin = createAdminClient();
  const { data: bRow } = await admin.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  const booking = bRow as Record<string, unknown> | null;
  if (!booking) return { error: e.notFound };

  const isBuyer = booking.buyer_id === user.id;
  const isSeller = sellerId != null && booking.seller_id === sellerId;
  if (!isBuyer && !isSeller) return { error: e.notYours };
  const status = booking.status as string;
  if (!CANCELLABLE.includes(status)) {
    return { error: e.cannotCancel };
  }
  // A seller answers an unaccepted request with Decline, not Cancel.
  if (isSeller && status === "pending") {
    return { error: e.useDecline };
  }

  const paid = Boolean(booking.paid_at);
  const total = Number(booking.total_charged);
  let fee = 0;
  if (paid && status !== "pending") {
    fee = cancellationFee(total, new Date(booking.scheduled_at as string).getTime(), {
      arrived: status === "arrived",
      bySeller: isSeller,
    });
  }

  const now = new Date().toISOString();
  const { data: done } = await admin
    .from("bookings")
    .update({
      status: "cancelled",
      cancelled_at: now,
      cancelled_by: isSeller ? "seller" : "buyer",
      cancel_reason: reason || null,
      cancellation_fee: fee,
    })
    .eq("id", bookingId)
    .eq("status", status)
    .select("id");
  if (!done?.length) return { error: e.changed };

  if (paid) {
    await createAutoRefund(admin, {
      bookingId,
      buyerId: booking.buyer_id as string,
      amount: round2(total - fee),
      kind: "cancellation",
      explanation:
        status === "pending"
          ? "Full refund: the customer withdrew the request before it was accepted."
          : isSeller
            ? `Full refund: the provider cancelled${reason ? `: ${reason}` : "."}`
            : fee > 0
              ? `Refund less the cancellation fee of LKR ${fee.toLocaleString("en-LK")}.`
              : "Full refund: cancelled more than 24 hours before the job.",
    });
  }

  // A late cancellation by the buyer pays the seller for the held slot: the
  // seller gets the same share of the fee as of a normal job (their usual
  // 90%), and Sewa keeps its usual share. Paid out after the normal hold.
  if (paid && !isSeller && fee > 0) {
    const sellerShare = round2(fee * (Number(booking.seller_net) / total));
    if (sellerShare > 0) {
      await admin.from("wallet_entries").insert({
        seller_id: booking.seller_id,
        booking_id: bookingId,
        type: "earning",
        amount: sellerShare,
        status: "pending",
        available_at: new Date(Date.now() + HOLD_WINDOW_HOURS * 3600_000).toISOString(),
        note: "Late cancellation by the customer",
      });
    }
  }

  if (isSeller) {
    const { data: strikes } = await admin.rpc("add_seller_strike", {
      p_seller: sellerId,
      p_booking: bookingId,
      p_reason: reason ? `Cancelled an accepted booking: ${reason}` : "Cancelled an accepted booking",
    });
    await notify(booking.buyer_id as string, "cancelled_by_seller", {
      bookingId,
      data: { amount: total },
      link: "/bookings",
    });
    await notify(user.id, "strike_added", { bookingId });
    if (Number(strikes) >= 3) {
      await notify(user.id, "seller_paused", {
        data: { reason: t.notify.kinds.strike_added.body },
        link: "/help",
      });
    }
  } else if (status !== "pending") {
    await notify(await sellerUserId(booking.seller_id as string), "cancelled_by_buyer", {
      bookingId,
      link: "/bookings",
    });
  }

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
    .select("id, status, total_charged, buyer_id, completed_at")
    .eq("id", bookingId)
    .maybeSingle();
  const booking = bRow as {
    id: string;
    status: string;
    total_charged: number;
    buyer_id: string;
    completed_at: string | null;
  } | null;
  if (!booking || booking.buyer_id !== user.id || booking.status !== "completed") {
    return { error: e.refundCompletedOnly };
  }
  // Disputes are accepted while the seller's payment is still held.
  const holdEnds = booking.completed_at
    ? new Date(booking.completed_at).getTime() + 72 * 3600_000
    : 0;
  if (Date.now() > holdEnds) {
    return { error: e.refundTooLate };
  }

  const admin = createAdminClient();
  const { data: pay } = await admin
    .from("payments")
    .select("id")
    .eq("booking_id", bookingId)
    .eq("status", "succeeded")
    .maybeSingle();
  if (!pay) return { error: e.paymentNotFound };

  const { error } = await admin.from("refunds").insert({
    payment_id: pay.id,
    booking_id: bookingId,
    requester_id: user.id,
    amount: booking.total_charged,
    reason,
    explanation: explanation || null,
    status: "pending",
    refund_method: "original",
    kind: "dispute",
  });
  if (error) return { error: e.alreadyReported };
  await admin.from("bookings").update({ status: "disputed" }).eq("id", bookingId).eq("status", "completed");
  const { data: sellerRow } = await admin.from("bookings").select("seller_id").eq("id", bookingId).maybeSingle();
  await notify(await sellerUserId(sellerRow?.seller_id), "dispute_opened", { bookingId });

  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}
