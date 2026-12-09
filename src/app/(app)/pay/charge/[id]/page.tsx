import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { DetailRow, Notice, Panel, PriceRow, PriceTotal, RowList } from "@/app/(app)/booking/[id]/booking-ui";
import { PayForm } from "../../[id]/pay-form";
import { payhereEnv, formatAmount, generateCheckoutHash } from "@/lib/payhere";
import { formatLKR } from "@/lib/pricing";
import { isUuid } from "@/lib/server/guards";
import { blockedBy } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";
import { fill, hoursLabel } from "@/i18n/format";
import type { BookingCharge } from "@/lib/supabase/types";

/**
 * Pay for more time or an extra the seller asked for during a job. The order
 * id is charge_<id>; the webhook adds it to the booking once PayHere confirms
 * the exact amount (charge_paid() in the database).
 */
export default async function PayChargePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const profile = await getCurrentProfile();
  const t = await getDictionary();
  const c = t.booking.charges;
  const f = t.booking.form;
  const p = t.booking.pay;

  const { data: chargeRow } = await supabase
    .from("booking_charges")
    .select("id, booking_id, kind, title, hours, service_amount, buyer_fee, total, status")
    .eq("id", id)
    .maybeSingle();
  const charge = chargeRow as Pick<
    BookingCharge,
    "id" | "booking_id" | "kind" | "title" | "hours" | "service_amount" | "buyer_fee" | "total" | "status"
  > | null;
  if (!charge) notFound();

  const { data: bookingRow } = await supabase
    .from("bookings")
    .select("id, status, buyer_id, hourly_rate, service:services(title), seller:seller_profiles(profile:profiles(full_name))")
    .eq("id", charge.booking_id)
    .maybeSingle();
  const booking = bookingRow as unknown as {
    id: string;
    status: string;
    buyer_id: string;
    hourly_rate: number | null;
    service: { title: string } | null;
    seller: { profile: { full_name: string } | null } | null;
  } | null;
  if (!booking || booking.buyer_id !== profile?.id) notFound();
  // Paid, declined, withdrawn or closed, or the job is over: back to the booking.
  if (charge.status !== "requested" || booking.status !== "in_progress") redirect(`/booking/${booking.id}`);

  const paused = await blockedBy("payments");
  const { merchantId, checkoutUrl, appUrl, configured: hasKeys } = payhereEnv();
  const configured = hasKeys && !paused;
  const amount = Number(charge.total);
  const orderId = `charge_${charge.id}`;
  const [firstName, ...rest] = (profile?.full_name || "Customer").split(" ");
  const sellerName = booking.seller?.profile?.full_name ?? f.sewaPro;
  const isTime = charge.kind === "time";
  const hours = isTime ? hoursLabel(Number(charge.hours), t.common) : "";
  const item = isTime ? fill(c.moreTime, { hours }) : (charge.title ?? "");

  const fields: Record<string, string> = {
    merchant_id: merchantId,
    return_url: `${appUrl}/booking/${booking.id}?charge=paid`,
    cancel_url: `${appUrl}/booking/${booking.id}`,
    notify_url: `${appUrl}/api/payments/payhere/webhook`,
    order_id: orderId,
    items: `${booking.service?.title ?? "Sewa service"}: ${item}`.slice(0, 100),
    currency: "LKR",
    amount: formatAmount(amount),
    first_name: firstName,
    last_name: rest.join(" ") || firstName,
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
    address: "",
    city: "Colombo",
    country: "Sri Lanka",
    hash: generateCheckoutHash(orderId, amount),
  };

  return (
    <div className="pb-24">
      <AppHeader title={isTime ? c.payTimeTitle : c.payExtraTitle} backHref={`/booking/${booking.id}`} />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <Panel title={booking.service?.title ?? f.service}>
          <RowList className="mt-2.5">
            <DetailRow
              icon={isTime ? "more_time" : "add_box"}
              label={item}
              sub={fill(t.booking.receipt.withName, { name: sellerName })}
              end={<Badge variant="warning">{c.status.requested}</Badge>}
            />
          </RowList>
        </Panel>

        <Panel title={f.priceBreakdown}>
          <div className="mt-1.5">
            <PriceRow
              label={
                isTime && booking.hourly_rate
                  ? fill(c.payTimeLine, { hours, rate: formatLKR(Number(booking.hourly_rate)) })
                  : item
              }
              value={formatLKR(Number(charge.service_amount))}
            />
            <PriceRow label={f.serviceFee} value={formatLKR(Number(charge.buyer_fee))} />
            <PriceTotal label={f.total} value={formatLKR(amount)} />
          </div>
          {isTime ? (
            <Notice icon="schedule" className="mt-3">
              {c.payTimeNote}
            </Notice>
          ) : null}
          <Notice icon="lock" className="mt-3">
            {fill(c.payHeld, { name: sellerName.split(" ")[0] })}
          </Notice>
        </Panel>

        <section className="mt-2">
          <h2 className="text-[23px]">{p.payWith}</h2>
          <RowList>
            <DetailRow
              icon="account_balance_wallet"
              label="PayHere"
              sub={p.methods}
              end={<Badge>{t.booking.ui.selected}</Badge>}
            />
          </RowList>
        </section>

        <div className="mt-2">
          {configured ? (
            <PayForm checkoutUrl={checkoutUrl} fields={fields} label={fill(c.approvePay, { amount: formatLKR(amount) })} />
          ) : (
            <Notice tone="warning" icon="info" title={p.unavailableTitle}>
              {paused ?? p.notSetUp}
            </Notice>
          )}
        </div>
        <p className="px-3 text-center text-xs leading-relaxed text-muted-foreground">{p.footer}</p>
      </div>
    </div>
  );
}
