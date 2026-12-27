import "server-only";
import type { AdminClient } from "./guards";
import { GATEWAY_RATE } from "@/lib/pricing";
import { round2 } from "./guards";

export interface MoneyView {
  collected: number; // everything buyers and sellers have paid Sewa
  gatewayFees: number; // estimated PayHere fees on that
  refundsSent: number;
  payoutsPaid: number;
  profitMoved: number;
  /** What the Half Motion account should hold for Sewa right now. */
  inAccount: number;
  /** Earned by sellers and not yet paid out (inside the hold, available, or in a run). */
  owedToSellers: number;
  sellerHeld: number;
  sellerAvailable: number;
  payoutsInRun: number;
  /** Paid by buyers for jobs not done yet; may still be refunded. */
  heldForUpcoming: number;
  upcomingCount: number;
  refundsToSend: number;
  refundsToSendCount: number;
  disputesOpen: number;
  disputesOpenCount: number;
  /** Sewa Credit people hold: it pays providers later, so it is set aside too. */
  creditHeld: number;
  creditPeople: number;
  creditFromReferrals: number;
  creditFromRefunds: number;
  creditFromConsole: number;
  creditSpent: number;
  /** Safe to move to the owner's account: what is left after everything above. */
  profitReady: number;
}

/**
 * Where Sewa's money is. One bank account holds everything; this splits it:
 *   in account = collected - PayHere fees - refunds sent - payouts paid - profit moved
 *   set aside  = owed to sellers + held for upcoming jobs + refunds to send + open disputes
 *                + Sewa Credit people hold
 *   profit ready to move = in account - set aside
 * PayHere fees are an estimate (GATEWAY_RATE) until real statements are matched.
 * Money PayHere has not settled yet is included in "collected".
 */
export async function moneyView(admin: AdminClient): Promise<MoneyView> {
  const { data } = await admin.rpc("money_summary");
  const m = (data ?? {}) as Record<string, number>;
  const n = (k: string) => Number(m[k] ?? 0);

  const collected = n("collected_bookings") + n("collected_plans") + n("collected_boosts");
  const gatewayFees = round2(collected * GATEWAY_RATE);
  const inAccount = round2(
    collected - gatewayFees - n("refunds_sent") - n("payouts_paid") - n("profit_moved"),
  );
  const owedToSellers = round2(n("seller_earnings") - n("seller_clawbacks") - n("payouts_paid"));
  // Credit is not cash anyone can take out, but a booking paid with it still
  // pays the provider in cash, so the balance people hold is kept back.
  const setAside =
    owedToSellers + n("held_for_upcoming") + n("refunds_to_send") + n("disputes_open") + n("credit_held");

  return {
    collected: round2(collected),
    gatewayFees,
    refundsSent: n("refunds_sent"),
    payoutsPaid: n("payouts_paid"),
    profitMoved: n("profit_moved"),
    inAccount,
    owedToSellers,
    sellerHeld: n("seller_held"),
    sellerAvailable: n("seller_available"),
    payoutsInRun: n("payouts_in_run"),
    heldForUpcoming: n("held_for_upcoming"),
    upcomingCount: n("upcoming_count"),
    refundsToSend: n("refunds_to_send"),
    refundsToSendCount: n("refunds_to_send_count"),
    disputesOpen: n("disputes_open"),
    disputesOpenCount: n("disputes_open_count"),
    creditHeld: n("credit_held"),
    creditPeople: n("credit_people"),
    creditFromReferrals: n("credit_from_referrals"),
    creditFromRefunds: n("credit_from_refunds"),
    creditFromConsole: n("credit_from_console"),
    creditSpent: n("credit_spent"),
    profitReady: Math.max(0, round2(inAccount - setAside)),
  };
}

/** Next Monday or Thursday on or after today, in Sri Lanka time. */
export function nextPayoutDay(from = new Date()): Date {
  for (let i = 0; i < 7; i++) {
    const d = new Date(from.getTime() + i * 24 * 3600_000);
    if (isPayoutDay(d)) return d;
  }
  return from;
}

export function isPayoutDay(from = new Date()): boolean {
  const day = new Date(from.getTime() + 5.5 * 3600_000).getUTCDay();
  return day === 1 || day === 4;
}

/** "20 Nov 2026" in Sri Lanka time. */
export function formatDay(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
}
