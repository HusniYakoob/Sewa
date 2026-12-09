/**
 * Sewa fee model — the single source of truth for money math.
 * Locked decisions:
 *   Buyer pays  +5% service fee on top of the listing price.
 *   Seller pays -10% platform commission (per seller; Pro and loyalty rates lower it).
 *   Sewa pays the PayHere fee out of its share.
 *   No Guarantee reserve at launch (docs/PRODUCTION_PLAN.md): the reserve stays 0.
 * The 10% commission is per-seller (Pro/loyalty tiers lower it later); the
 * 2.5% gateway share and the 5% buyer fee are fixed.
 * All amounts are LKR, rounded to 2 decimals.
 */

export const BUYER_FEE_RATE = 0.05;
export const DEFAULT_COMMISSION_RATE = 0.1; // platform commission, per-seller
export const GATEWAY_RATE = 0.025; // estimated PayHere cost, paid by Sewa
export const GUARANTEE_RESERVE_RATE = 0; // no Guarantee at launch

/** Hold window before completed earnings become withdrawable (hours). */
export const HOLD_WINDOW_HOURS = 72;
/** Hours a seller has to accept a paid request before it expires with a full refund. */
export const REQUEST_WINDOW_HOURS = 24;
/** Smallest payout sent in a payout run (LKR). Smaller balances wait for the next run. */
export const MIN_PAYOUT = 1000;

/** Where a price sits against the admin's range for its category. */
export type PriceMark = "low" | "good" | "high";
export function priceMark(price: number, guide: { low: number; high: number } | null): PriceMark | null {
  if (!guide || !Number.isFinite(price) || price <= 0) return null;
  if (price < Number(guide.low)) return "low";
  if (price > Number(guide.high)) return "high";
  return "good";
}

/** Active service listings a seller may have: 3 on the free plan, 10 on Pro. */
export const FREE_SERVICE_LIMIT = 3;
export const PRO_SERVICE_LIMIT = 10;

export function serviceLimitFor(isPro: boolean): number {
  return isPro ? PRO_SERVICE_LIMIT : FREE_SERVICE_LIMIT;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface FeeBreakdown {
  serviceAmount: number; // listing price * quantity
  buyerFee: number; // 5% of serviceAmount
  totalCharged: number; // what the buyer pays
  sellerCommission: number; // deducted from the seller (commission only)
  sellerNet: number; // what the seller keeps
  guaranteeReserve: number; // set aside into the Guarantee pool
  gatewayFee: number; // estimated PayHere cost
  platformNet: number; // what Sewa actually retains
}

/**
 * Compute the full fee breakdown for a booking.
 * @param serviceAmount listing price times quantity/hours, in LKR
 * @param commissionRate platform commission for this seller (default 10%)
 */
export function computeFees(
  serviceAmount: number,
  commissionRate: number = DEFAULT_COMMISSION_RATE,
): FeeBreakdown {
  const buyerFee = round2(serviceAmount * BUYER_FEE_RATE);
  const totalCharged = round2(serviceAmount + buyerFee);
  const sellerCommission = round2(serviceAmount * commissionRate);
  const sellerNet = round2(serviceAmount - sellerCommission);
  const guaranteeReserve = round2(serviceAmount * GUARANTEE_RESERVE_RATE);
  const gatewayFee = round2(totalCharged * GATEWAY_RATE);
  const platformNet = round2(
    buyerFee + sellerCommission - guaranteeReserve - gatewayFee,
  );

  return {
    serviceAmount: round2(serviceAmount),
    buyerFee,
    totalCharged,
    sellerCommission,
    sellerNet,
    guaranteeReserve,
    gatewayFee,
    platformNet,
  };
}

/**
 * Cancellation fee retained on a paid booking. Buyer-initiated fees scale with
 * lateness; once the seller has arrived the fee is heavy so a "meet then cancel
 * for cash" costs the same as staying on-platform. A seller-initiated cancel
 * is free to the buyer (full refund) and penalized separately.
 */
export function cancellationFee(
  totalCharged: number,
  scheduledAtMs: number,
  opts: { arrived: boolean; bySeller: boolean; sellerLate?: boolean },
): number {
  // Kept in step with buyer_cancel_fee() in the database, which decides.
  if (opts.bySeller || opts.sellerLate) return 0;
  if (opts.arrived) return round2(totalCharged * 0.5);
  const hours = (scheduledAtMs - Date.now()) / 3_600_000;
  if (hours >= 24) return 0;
  if (hours >= 2) return round2(totalCharged * 0.25);
  return round2(totalCharged * 0.5);
}

/** Still inside the hold window after a job ended, when it can be disputed. */
export function withinHold(endedAt: string | null): boolean {
  return !!endedAt && Date.now() < new Date(endedAt).getTime() + HOLD_WINDOW_HOURS * 3_600_000;
}

/** Minutes of grace before a seller counts as late (seller_is_late() in the database). */
export const LATE_GRACE_MINUTES = 15;

/**
 * The seller is late: they said so, or more than 15 minutes have passed since
 * the time (or the new time they gave) without them arriving. The buyer may
 * then cancel free.
 */
export function sellerIsLate(b: {
  status: string;
  scheduled_at: string;
  late_reported_at?: string | null;
  late_eta_at?: string | null;
}): boolean {
  if (b.status !== "accepted") return false;
  if (b.late_reported_at) return true;
  const due = new Date(b.late_eta_at ?? b.scheduled_at).getTime();
  return Date.now() > due + LATE_GRACE_MINUTES * 60_000;
}

/** Hourly ads: the minimum hours a seller may set, and the most a booking pays for up front. */
export const MIN_HOURS_OPTIONS = [1, 2, 3, 4] as const;
export const MAX_BOOKED_HOURS = 12;
/** More time asked for during a job, in hours (database: request_charge). */
export const MORE_TIME_OPTIONS = [0.5, 1, 1.5, 2, 3, 4] as const;
/** An extra during a job: at least LKR 100 (database: request_charge). */
export const MIN_EXTRA = 100;
export const MAX_EXTRA = 1_000_000;

/** The hours a buyer can book on an hourly ad: the minimum up to 12, in half hours. */
export function hourChoices(minHours: number): number[] {
  const out: number[] = [];
  for (let h = Math.max(1, minHours); h <= MAX_BOOKED_HOURS; h += 0.5) out.push(h);
  return out;
}

/**
 * The hours charged for time worked: rounded to the nearest 30 minutes, at
 * least the minimum, never more than paid for (complete_booking() decides).
 */
export function billedHours(workedMinutes: number, minHours: number, paidHours: number): number {
  const rounded = Math.round(workedMinutes / 30) / 2;
  return Math.min(paidHours, Math.max(minHours, rounded));
}

/** Format an LKR amount for display, e.g. 5000 -> "LKR 5,000.00". */
export function formatLKR(amount: number): string {
  return `LKR ${amount.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
