/**
 * What a booking came to for the customer once more time and extras are
 * counted (0022): the booking's own payment, each paid request on the day,
 * and the unused time returned when an hourly job ended early.
 */
export function bookingMoney(
  b: { service_amount: number; buyer_fee: number; total_charged: number; unused_refund?: number | null },
  paidCharges: { service_amount: number; total: number }[],
) {
  const round = (n: number) => Math.round(n * 100) / 100;
  const extraService = paidCharges.reduce((n, c) => n + Number(c.service_amount), 0);
  const extraTotal = paidCharges.reduce((n, c) => n + Number(c.total), 0);
  const refund = Number(b.unused_refund ?? 0);
  return {
    /** The fee on the booking and on every paid request. */
    fee: round(Number(b.buyer_fee) + extraTotal - extraService),
    /** The work itself: the booking and every paid request, fees left out. */
    service: round(Number(b.service_amount) + extraService),
    /** Paid requests, fee included. */
    extraTotal: round(extraTotal),
    refund: round(refund),
    /** Everything paid, less the unused time returned. */
    total: round(Number(b.total_charged) + extraTotal - refund),
  };
}
