import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Kicker,
  PriceRow,
  PriceTotal,
  RowIcon,
  TicketCard,
  TicketCut,
  TicketField,
  TicketHead,
} from "@/app/(app)/booking/[id]/booking-ui";
import { listingArt, type ListingArtworkSource } from "@/lib/subcategory-art";
import { formatLKR } from "@/lib/pricing";
import type { BookingStatus } from "@/lib/supabase/types";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate, formatTime, hoursLabel } from "@/i18n/format";
import { bookingMoney } from "@/lib/booking-money";
import { ReceiptActions } from "./receipt-actions";

/**
 * Printing (Download PDF) keeps only the receipt card: everything else on the
 * screen, the app bars included, is hidden, and the ink header keeps its colour.
 */
const PRINT_CSS = `@media print {
  @page { margin: 12mm; }
  body * { visibility: hidden !important; }
  #sewa-receipt, #sewa-receipt * { visibility: visible !important; }
  #sewa-receipt { position: absolute; left: 0; top: 0; width: 100%; max-width: 540px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getDictionary();
  const w = t.booking.receipt;
  const d = t.booking.detail;
  const locale = await getLocale();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, buyer_id, paid_at, scheduled_at, completed_at, location, service_amount, buyer_fee, total_charged, unused_refund, price_unit, hourly_rate, duration_hours, service_id, service:services(title, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*)), seller:seller_profiles(rating, total_reviews, profile:profiles(full_name))",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const b = data as unknown as {
    id: string;
    status: BookingStatus;
    buyer_id: string;
    paid_at: string | null;
    scheduled_at: string;
    completed_at: string | null;
    location: string | null;
    service_amount: number;
    buyer_fee: number;
    total_charged: number;
    unused_refund: number | null;
    price_unit: "job" | "hour";
    hourly_rate: number | null;
    duration_hours: number;
    service_id: string;
    service: ListingArtworkSource | null;
    seller: { rating: number; total_reviews: number; profile: { full_name: string } | null } | null;
  };

  const { data: payment } = await supabase
    .from("payments")
    .select("payhere_payment_id, payment_method, created_at, credit_amount")
    .eq("booking_id", id)
    .is("charge_id", null)
    .eq("status", "succeeded")
    .maybeSingle();

  // More time and extras paid on the day (0022).
  const { data: chargeRows } = await supabase
    .from("booking_charges")
    .select("id, kind, title, hours, service_amount, total")
    .eq("booking_id", id)
    .eq("status", "paid")
    .order("paid_at");
  const charges = (chargeRows ?? []) as {
    id: string;
    kind: "time" | "extra";
    title: string | null;
    hours: number | null;
    service_amount: number;
    total: number;
  }[];
  const money = bookingMoney(b, charges);
  const c = t.booking.charges;

  const ref = `SW-${id.slice(0, 5).toUpperCase()}`;
  const txn = payment?.payhere_payment_id ?? null;
  const title = b.service?.title ?? t.booking.form.service;
  const sellerName = b.seller?.profile?.full_name ?? "";
  const reviews = Number(b.seller?.total_reviews ?? 0);
  const rating = reviews > 0 ? Number(b.seller?.rating ?? 0).toFixed(1) : null;
  const when = new Date(b.completed_at ?? b.scheduled_at);
  const fee = money.fee;
  const hourlyLine =
    b.price_unit === "hour" && b.hourly_rate !== null
      ? fill(t.booking.form.hoursLine, {
          hours: hoursLabel(Number(b.duration_hours), t.common),
          rate: formatLKR(b.hourly_rate),
        })
      : null;
  const isBuyer = b.buyer_id === user?.id;
  const canEmail = isBuyer && Boolean(b.paid_at) && Boolean(process.env.RESEND_API_KEY);

  const statusVariant: Record<BookingStatus, "neutral" | "success" | "warning" | "danger" | "info"> = {
    pending: "warning",
    accepted: "success",
    declined: "danger",
    arrived: "info",
    in_progress: "info",
    completed: "success",
    cancelled: "danger",
    disputed: "warning",
  };
  const badge =
    b.status === "completed" && b.paid_at ? (
      <Badge variant="success">
        <Icon name="check_circle" />
        {w.paymentCompleted}
      </Badge>
    ) : (
      <Badge variant={statusVariant[b.status]}>{t.status[b.status]}</Badge>
    );

  return (
    <div className="pb-24">
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">
        <AppHeader
          title={w.title}
          backHref="/bookings?tab=completed"
          action={{ href: "/help", icon: "support_agent", label: w.help }}
        />
      </div>

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <TicketCard id="sewa-receipt" textured>
          <TicketHead
            plain
            kicker={w.kicker}
            reference={ref}
            badge={badge}
            art={listingArt(b.service)}
            title={title}
            sub={
              sellerName ? (
                <span className="flex flex-wrap items-center gap-x-1.5">
                  <span>{fill(w.withName, { name: sellerName })}</span>
                  {rating ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className="inline-flex items-center gap-0.5"
                        role="img"
                        aria-label={fill(w.ratingLabel, { rating })}
                      >
                        {rating}
                        <Icon name="star" filled className="star-on text-xs" />
                      </span>
                    </>
                  ) : null}
                </span>
              ) : null
            }
          />

          <div className="p-4">
            <dl className="grid grid-cols-3 gap-2.5">
              <TicketField
                label={d.date}
                value={formatDate(when, locale, { weekday: "short", day: "numeric", month: "short" })}
              />
              <TicketField label={d.time} value={formatTime(when, locale)} />
              <TicketField label={d.paid} value={formatLKR(money.total)} />
            </dl>
            {b.location || payment?.payment_method ? (
              <div className="mt-3 flex flex-col gap-2 text-xs font-semibold text-muted-foreground">
                {b.location ? (
                  <p className="flex items-start gap-2 [overflow-wrap:anywhere]">
                    <Icon name="location_on" className="mt-px flex-none text-base" />
                    {b.location}
                  </p>
                ) : null}
                {payment?.payment_method ? (
                  <p className="flex items-start gap-2 [overflow-wrap:anywhere]">
                    <Icon name="credit_card" className="mt-px flex-none text-base" />
                    <span>
                      <span className="sr-only">{w.method}: </span>
                      {payment.payment_method}
                    </span>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <TicketCut plain />

          <div className="p-4">
            <Kicker>{w.summary}</Kicker>
            <div className="mt-1.5 text-sm">
              <PriceRow
                label={
                  hourlyLine ? (
                    <>
                      {title}
                      <span className="block text-xs">{hourlyLine}</span>
                    </>
                  ) : (
                    title
                  )
                }
                value={formatLKR(b.service_amount)}
              />
              {charges.map((x) => (
                <PriceRow
                  key={x.id}
                  label={
                    x.kind === "time"
                      ? fill(c.moreTime, { hours: hoursLabel(Number(x.hours), t.common) })
                      : (x.title ?? "")
                  }
                  value={formatLKR(x.service_amount)}
                />
              ))}
              {fee > 0 ? <PriceRow label={t.booking.form.serviceFee} value={formatLKR(fee)} /> : null}
              {money.refund > 0 ? (
                <PriceRow label={c.billRefund} value={`− ${formatLKR(money.refund)}`} />
              ) : null}
              <PriceTotal label={w.totalPaid} value={formatLKR(money.total)} />
              {Number(payment?.credit_amount ?? 0) > 0 ? (
                <>
                  <PriceRow label={t.credit.paidWithCredit} value={formatLKR(Number(payment?.credit_amount))} />
                  <PriceRow
                    label={t.credit.paidByCard}
                    value={formatLKR(Math.max(0, money.total - Number(payment?.credit_amount)))}
                  />
                </>
              ) : null}
            </div>
            <p className="mt-3.5 text-center font-mono text-[11px] tracking-wide text-muted-foreground [overflow-wrap:anywhere]">
              {w.refLabel}: {ref}
              {txn ? ` · ${w.transactionId}: ${txn}` : ""}
            </p>
          </div>
        </TicketCard>

        <ReceiptActions
          bookingId={b.id}
          canEmail={canEmail}
          shareTitle={`${w.kicker} #${ref}`}
          shareText={fill(w.shareText, { ref: `#${ref}`, service: title, total: formatLKR(money.total) })}
        />

        <section className="print:hidden">
          <Kicker className="mb-2">{w.needHelp}</Kicker>
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <Link
              href={`/help/report?booking=${id}`}
              className="flex min-h-[60px] items-center gap-3 border-b border-border px-3.5 py-2.5 hover:bg-hover"
            >
              <RowIcon icon="flag" />
              <span className="min-w-0 flex-1 text-sm font-extrabold leading-snug">{w.report}</span>
              <Icon name="chevron_right" className="flex-none text-[15px] text-muted-foreground" />
            </Link>
            <Link href="/help" className="flex min-h-[60px] items-center gap-3 px-3.5 py-2.5 hover:bg-hover">
              <RowIcon icon="support_agent" />
              <span className="min-w-0 flex-1 text-sm font-extrabold leading-snug">{w.support}</span>
              <Icon name="chevron_right" className="flex-none text-[15px] text-muted-foreground" />
            </Link>
          </div>
        </section>

        <Link
          href={`/service/${b.service_id}`}
          className={`${buttonVariants({ block: true })} mt-1 print:hidden`}
        >
          {w.bookAgain}
        </Link>
      </div>
    </div>
  );
}
