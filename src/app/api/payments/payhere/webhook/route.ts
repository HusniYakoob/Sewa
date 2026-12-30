import { NextResponse } from "next/server";
import { verifyNotifySignature, payhereEnv, PAYHERE_STATUS, formatAmount } from "@/lib/payhere";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendSoon } from "@/lib/server/notify";
import { settleBookingPayment } from "@/lib/server/booking-payment";
import { logError } from "@/lib/server/error-log";
import { isUuid } from "@/lib/server/guards";

export const runtime = "nodejs";

type Admin = ReturnType<typeof createAdminClient>;

/** Only what we need from PayHere's message is logged; card details are not. */
function safeLog(p: Record<string, string>) {
  return {
    order_id: p.order_id,
    payment_id: p.payment_id,
    payhere_amount: p.payhere_amount,
    payhere_currency: p.payhere_currency,
    status_code: p.status_code,
    method: p.method,
    status_message: p.status_message,
  };
}

/** The amount PayHere reports must match what we asked for, to the cent. */
function amountMatches(p: Record<string, string>, expected: number): boolean {
  return p.payhere_currency === "LKR" && p.payhere_amount === formatAmount(Number(expected));
}

async function logEvent(admin: Admin, event: string, p: Record<string, string>, paymentId: string | null = null) {
  await admin.from("payment_logs").insert({
    payment_id: paymentId,
    event_type: event,
    new_status: p.status_code,
    metadata: safeLog(p),
  });
}

/**
 * PayHere notify_url: the server-to-server message after a payment attempt.
 *
 * Checks, in order: Sewa's merchant id, the signature (made with our merchant
 * secret), success status, and the exact amount and currency we charged.
 * Then, depending on the order id:
 *   plan_<id>   a seller plan purchase
 *   boost_<id>  a boosted listing
 *   charge_<id> more time or an extra during a job (charge_paid() in the
 *               database adds it, or refunds it in full if it came too late)
 *   <uuid>      a booking: payment is held, and the seller has 24 hours to
 *               accept (the request expires with a full refund otherwise).
 *               The amount may be less than the price when Sewa Credit pays
 *               the rest (settleBookingPayment).
 * Every branch only acts on rows still waiting for payment, so a repeated
 * message changes nothing.
 */
export async function POST(req: Request) {
  const { merchantId, configured } = payhereEnv();
  if (!configured) return new NextResponse("not configured", { status: 503 });

  const form = await req.formData();
  const p = Object.fromEntries(
    Array.from(form.entries()).map(([k, v]) => [k, String(v)]),
  ) as Record<string, string>;

  if (p.merchant_id !== merchantId) {
    return new NextResponse("unknown merchant", { status: 400 });
  }
  const valid = verifyNotifySignature({
    merchant_id: p.merchant_id,
    order_id: p.order_id ?? "",
    payhere_amount: p.payhere_amount ?? "",
    payhere_currency: p.payhere_currency ?? "",
    status_code: p.status_code ?? "",
    md5sig: p.md5sig ?? "",
  });
  if (!valid) return new NextResponse("invalid signature", { status: 400 });

  const admin = createAdminClient();

  if (p.status_code !== PAYHERE_STATUS.SUCCESS) {
    if (p.status_code === PAYHERE_STATUS.CHARGEDBACK) {
      await logEvent(admin, "chargeback", p);
      // Opens a case for the console and holds the seller's earning for the job.
      await admin.rpc("record_chargeback", {
        p_order: p.order_id ?? "",
        p_payment: p.payment_id ?? "",
        p_amount: Number(p.payhere_amount ?? 0) || 0,
      });
      sendSoon();
    }
    return NextResponse.json({ ok: true });
  }

  const orderId = p.order_id;
  const now = new Date();

  // ---- Seller plan purchase -------------------------------------------------
  if (orderId.startsWith("plan_")) {
    const purchaseId = orderId.slice("plan_".length);
    const { data: purchase } = await admin
      .from("plan_purchases")
      .select("id, seller_id, plan_id, status, amount")
      .eq("id", purchaseId)
      .maybeSingle();
    if (!purchase || purchase.status !== "pending") return NextResponse.json({ ok: true });
    if (!amountMatches(p, purchase.amount)) {
      await logEvent(admin, "amount_mismatch_plan", p);
      return NextResponse.json({ ok: true });
    }
    const { data: claimed } = await admin
      .from("plan_purchases")
      .update({ status: "succeeded", payhere_payment_id: p.payment_id ?? null, processed_at: now.toISOString() })
      .eq("id", purchaseId)
      .eq("status", "pending")
      .select("id");
    if (!claimed?.length) return NextResponse.json({ ok: true });
    const { data: plan } = await admin
      .from("plans")
      .select("commission_rate")
      .eq("id", purchase.plan_id)
      .maybeSingle();
    await admin
      .from("seller_profiles")
      .update({
        plan_id: purchase.plan_id,
        commission_rate: plan?.commission_rate ?? 0.1,
        is_pro: true,
        plan_renews_at: new Date(now.getTime() + 30 * 24 * 3600 * 1000).toISOString(),
      })
      .eq("id", purchase.seller_id);
    await logEvent(admin, "plan_paid", p);
    return NextResponse.json({ ok: true });
  }

  // ---- Boosted listing ------------------------------------------------------
  if (orderId.startsWith("boost_")) {
    const boostId = orderId.slice("boost_".length);
    const { data: boost } = await admin
      .from("boosts")
      .select("id, service_id, days, amount, status")
      .eq("id", boostId)
      .maybeSingle();
    if (!boost || boost.status !== "pending") return NextResponse.json({ ok: true });
    if (!amountMatches(p, boost.amount)) {
      await logEvent(admin, "amount_mismatch_boost", p);
      return NextResponse.json({ ok: true });
    }
    // A second boost on the same ad starts when the current one ends.
    const { data: live } = await admin
      .from("boosts")
      .select("ends_at")
      .eq("service_id", boost.service_id)
      .eq("status", "active")
      .order("ends_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const liveEnd = live?.ends_at ? new Date(live.ends_at) : null;
    const start = liveEnd && liveEnd > now ? liveEnd : now;
    const end = new Date(start.getTime() + Number(boost.days) * 24 * 3600 * 1000);
    await admin
      .from("boosts")
      .update({
        status: "active",
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        paid_at: now.toISOString(),
        payhere_payment_id: p.payment_id ?? null,
      })
      .eq("id", boostId)
      .eq("status", "pending");
    await logEvent(admin, "boost_paid", p);
    return NextResponse.json({ ok: true });
  }

  // ---- More time or an extra ------------------------------------------------
  if (orderId.startsWith("charge_")) {
    const chargeId = orderId.slice("charge_".length);
    if (!isUuid(chargeId) || p.payhere_currency !== "LKR") {
      await logEvent(admin, "unknown_order", p);
      return NextResponse.json({ ok: true });
    }
    const { data, error } = await admin.rpc("charge_paid", {
      p_charge: chargeId,
      p_amount: Number(p.payhere_amount),
      p_payhere_id: p.payment_id ?? null,
      p_method: p.method ?? null,
    });
    const res = (data ?? {}) as { ok?: boolean; error?: string; refunded?: boolean; already?: boolean };
    if (error || res.error) {
      await logEvent(admin, res.error === "amount_mismatch" ? "amount_mismatch_charge" : "charge_failed", p);
      // A failure on our side: PayHere tries the message again.
      if (error) await logError("webhook", error.message || "charge_paid failed", { path: "PayHere charge" });
      return error ? new NextResponse("retry", { status: 500 }) : NextResponse.json({ ok: true });
    }
    if (!res.already) await logEvent(admin, res.refunded ? "charge_late_refunded" : "charge_paid", p);
    sendSoon();
    return NextResponse.json({ ok: true });
  }

  // ---- Booking --------------------------------------------------------------
  // The card part of a booking: the database takes any Sewa Credit the
  // customer chose and checks the two add up to the price.
  if (!isUuid(orderId) || p.payhere_currency !== "LKR") {
    await logEvent(admin, "unknown_order", p);
    return NextResponse.json({ ok: true });
  }
  const result = await settleBookingPayment(admin, {
    bookingId: orderId,
    cash: Number(p.payhere_amount),
    payhereId: p.payment_id ?? null,
    method: p.method ?? null,
  });
  if (result.event === "payment_failed") {
    await logEvent(admin, "booking_payment_failed", p);
    await logError("webhook", "Booking payment could not be saved", { path: "PayHere booking" });
    // A failure on our side: PayHere tries the message again.
    return new NextResponse("retry", { status: 500 });
  }
  if (result.event !== "already") await logEvent(admin, result.event, p, result.paymentId);
  sendSoon();
  return NextResponse.json({ ok: true });
}
