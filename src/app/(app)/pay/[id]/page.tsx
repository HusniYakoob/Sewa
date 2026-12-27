import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/nav/app-header";
import {
  DetailRow,
  Notice,
  Panel,
  PriceRow,
  PriceTotal,
  RowList,
} from "@/app/(app)/booking/[id]/booking-ui";
import { PayForm } from "./pay-form";
import { CreditPanel, PayWithCreditButton } from "./credit-panel";
import { payhereEnv, formatAmount, generateCheckoutHash } from "@/lib/payhere";
import { formatLKR } from "@/lib/pricing";
import { blockedBy } from "@/lib/server/settings";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDateTime, hoursLabel } from "@/i18n/format";

export default async function PayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const profile = await getCurrentProfile();
  const t = await getDictionary();
  const locale = await getLocale();
  const f = t.booking.form;
  const p = t.booking.pay;
  const u = t.booking.ui;
  const included = [f.included1, f.included2];

  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, scheduled_at, location, service_amount, buyer_fee, total_charged, credit_used, buyer_id, paid_at, price_unit, hourly_rate, paid_hours, service:services(title), seller:seller_profiles(rating, total_reviews, total_bookings, nic_verified, profile:profiles(full_name))",
    )
    .eq("id", id)
    .maybeSingle();

  const booking = data as unknown as {
    id: string;
    status: string;
    scheduled_at: string;
    location: string | null;
    service_amount: number;
    buyer_fee: number;
    total_charged: number;
    credit_used: number;
    buyer_id: string;
    paid_at: string | null;
    price_unit: "job" | "hour";
    hourly_rate: number | null;
    paid_hours: number | null;
    service: { title: string } | null;
    seller: {
      rating: number;
      total_reviews: number;
      nic_verified: boolean;
      total_bookings: number;
      profile: { full_name: string } | null;
    } | null;
  } | null;

  if (!booking || booking.buyer_id !== profile?.id) notFound();
  if (booking.status !== "pending") redirect(`/booking/${id}`);
  // Already paid: the request is with the seller.
  if (booking.paid_at) redirect(`/booking/${id}/requested`);

  const paused = await blockedBy("payments");
  const { merchantId, checkoutUrl, appUrl, configured: hasKeys } = payhereEnv();
  const configured = hasKeys && !paused;
  const amount = Number(booking.total_charged);
  // Sewa Credit the customer chose; the card pays the rest. The PayHere hash
  // is for the card part, and the database checks the two add up.
  const { data: balanceData } = await supabase.rpc("my_credit");
  const balance = Number(balanceData ?? 0);
  const creditUsed = Math.min(Number(booking.credit_used ?? 0), amount);
  const cardAmount = Math.round((amount - creditUsed) * 100) / 100;
  const c = t.credit;
  const [firstName, ...rest] = (profile?.full_name || "Customer").split(" ");
  const lastName = rest.join(" ") || firstName;
  const scheduled = new Date(booking.scheduled_at);

  const fields: Record<string, string> = {
    merchant_id: merchantId,
    return_url: `${appUrl}/booking/${id}/requested?returned=1`,
    cancel_url: `${appUrl}/booking/${id}?cancelled=1`,
    notify_url: `${appUrl}/api/payments/payhere/webhook`,
    order_id: id,
    items: booking.service?.title ?? "Sewa service",
    currency: "LKR",
    amount: formatAmount(cardAmount),
    first_name: firstName,
    last_name: lastName,
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
    address: "",
    city: "Colombo",
    country: "Sri Lanka",
    hash: generateCheckoutHash(id, cardAmount),
  };

  const sellerName = booking.seller?.profile?.full_name ?? f.sewaPro;
  const jobs = booking.seller?.total_bookings ?? 0;

  return (
    <div className="pb-24">
      <AppHeader title={f.reviewTitle} backHref="/bookings" />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <Panel title={booking.service?.title ?? f.service}>
          <div className="mt-2.5 flex items-center gap-[11px]">
            <Avatar name={sellerName} />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[15px] font-extrabold tracking-tight">
                {sellerName}
                {booking.seller?.nic_verified ? (
                  <Icon name="verified" label={t.browse.card.verified} className="text-sm text-success" />
                ) : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {(booking.seller?.total_reviews ?? 0) > 0 ? (
                  <>
                    <Icon name="star" filled className="star-on inline align-[-2px] text-xs" />{" "}
                    {Number(booking.seller?.rating ?? 0).toFixed(1)}{" "}
                  </>
                ) : (
                  <>{t.browse.card.newSeller} </>
                )}
                {jobs === 0 ? null : jobs === 1 ? p.jobsOne : fill(p.jobsMany, { count: jobs })}
              </p>
            </div>
          </div>
          <RowList className="mt-3">
            <DetailRow
              icon="calendar_month"
              label={u.scheduledTime}
              sub={formatDateTime(scheduled, locale, {
                weekday: "long",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            />
            {booking.location ? (
              <DetailRow icon="location_on" label={u.serviceAddress} sub={booking.location} />
            ) : null}
          </RowList>
        </Panel>

        <Panel title={f.whatIsIncluded}>
          <ul className="mt-2 flex flex-col gap-2">
            {included.map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs leading-relaxed">
                <Icon name="check_circle" className="mt-px flex-none text-base text-success" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={f.priceBreakdown}>
          <div className="mt-1.5">
            <PriceRow
              label={
                booking.price_unit === "hour"
                  ? `${p.jobAmount} · ${fill(f.hoursLine, {
                      hours: hoursLabel(Number(booking.paid_hours), t.common),
                      rate: formatLKR(Number(booking.hourly_rate)),
                    })}`
                  : p.jobAmount
              }
              value={formatLKR(booking.service_amount)}
            />
            <PriceRow label={f.serviceFee} value={formatLKR(booking.buyer_fee)} />
            <PriceTotal label={f.total} value={formatLKR(amount)} />
            {creditUsed > 0 ? (
              <>
                <PriceRow label={c.creditRow} value={`− ${formatLKR(creditUsed)}`} />
                <PriceTotal label={c.toPay} value={formatLKR(cardAmount)} />
              </>
            ) : null}
          </div>
          {booking.price_unit === "hour" ? (
            <Notice icon="schedule" className="mt-3">
              {f.hoursNote}
            </Notice>
          ) : null}
          <Notice icon="lock" className="mt-3">
            {p.heldNote}
          </Notice>
        </Panel>

        <Panel title={f.cancelPolicy}>
          <div className="mt-1.5">
            <PriceRow label={p.moreThan24} value={<Badge variant="success">{f.free}</Badge>} />
            <PriceRow label={p.within24} value={<Badge variant="warning">{f.fee25}</Badge>} />
            <PriceRow label={p.afterProArrives} value={<Badge variant="danger">{f.fee50}</Badge>} />
          </div>
        </Panel>

        {balance > 0 || creditUsed > 0 ? (
          <CreditPanel bookingId={booking.id} balance={balance} used={creditUsed} />
        ) : null}

        {cardAmount > 0 ? (
        <section className="mt-2">
          <h2 className="text-[23px]">{p.payWith}</h2>
          <RowList>
            <DetailRow
              icon="account_balance_wallet"
              label="PayHere"
              sub={p.methods}
              end={<Badge>{u.selected}</Badge>}
            />
          </RowList>
        </section>
        ) : null}

        <div className="mt-2">
          {cardAmount === 0 && !paused ? (
            <PayWithCreditButton bookingId={booking.id} amount={amount} />
          ) : configured ? (
            <PayForm checkoutUrl={checkoutUrl} fields={fields} label={fill(p.payAmount, { amount: formatLKR(cardAmount) })} />
          ) : (
            <Notice tone="warning" icon="info" title={p.unavailableTitle}>
              {paused ?? p.notSetUp}
            </Notice>
          )}
        </div>
        <p className="px-3 text-center text-xs leading-relaxed text-muted-foreground">
          {p.footer}
        </p>
      </div>
    </div>
  );
}
