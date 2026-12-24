"use client";

import { Icon } from "@/components/ui/icon";
import { useActionState } from "react";
import { approveBookingRequest, declineBookingRequest, type JobState } from "./seller-actions";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DetailRow,
  ErrorLine,
  Notice,
  Panel,
  PriceRow,
  PriceTotal,
  RowList,
} from "./booking-ui";
import { formatLKR } from "@/lib/pricing";
import { useT, useLocale } from "@/i18n/client";
import { fill, formatDate, formatTime, hoursLabel } from "@/i18n/format";

export function BookingRequestReview({
  top,
  bookingId,
  buyerName,
  buyerSince,
  buyerScore,
  serviceTitle,
  packageName,
  scheduledAt,
  durationHours,
  location,
  totalCharged,
  hourly = null,
  sellerCommission,
  sellerNet,
  planLabel,
}: {
  /** Shown first: a new time the customer asked for. */
  top?: React.ReactNode;
  bookingId: string;
  buyerName: string;
  buyerSince: string | null;
  /** The customer's average from providers' private ratings, if any. */
  buyerScore: { rating: number; count: number } | null;
  serviceTitle: string;
  packageName: string | null;
  scheduledAt: string;
  durationHours: number;
  location: string | null;
  /** The job amount the commission is taken from (the buyer's 5% fee is not the seller's). */
  totalCharged: number;
  /** An hourly booking: the hours paid for and the rate. */
  hourly?: { hours: number; rate: number } | null;
  sellerCommission: number;
  sellerNet: number;
  planLabel: string;
}) {
  const t = useT();
  const r = t.booking.request;
  const locale = useLocale();
  const [approveState, approveAction, approving] = useActionState<JobState, FormData>(
    approveBookingRequest,
    {},
  );
  const [declineState, declineAction, declining] = useActionState<JobState, FormData>(
    declineBookingRequest,
    {},
  );

  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationHours * 3_600_000);
  const buyerFirstName = buyerName.split(" ")[0];
  const joinedLabel = buyerSince
    ? formatDate(buyerSince, locale, { month: "short", year: "numeric" })
    : null;
  const area = location?.split(",").pop()?.trim() || location;

  return (
    <div className="pb-24">
      <AppHeader title={r.title} backHref="/bookings" />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        {top}
        <Panel>
          <div className="flex items-center gap-[11px]">
            <Avatar name={buyerName} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-extrabold tracking-tight">{buyerName}</p>
              <p className="flex flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
                {buyerScore ? (
                  <>
                    <Icon name="star" filled className="star-on text-sm" />
                    <span className="font-bold text-foreground">
                      {fill(buyerScore.count === 1 ? t.ratings.customerScoreOne : t.ratings.customerScore, {
                        rating: buyerScore.rating.toFixed(1),
                        count: buyerScore.count,
                      })}
                    </span>
                  </>
                ) : (
                  t.ratings.newCustomerNoRatings
                )}
                {joinedLabel ? <span>· {fill(r.joined, { date: joinedLabel })}</span> : null}
              </p>
            </div>
          </div>
          <Notice icon="lock" className="mt-3">
            {r.contactLocked}
          </Notice>
        </Panel>

        <Panel title={r.requestedService}>
          <RowList className="mt-2.5">
            <DetailRow
              icon="home_repair_service"
              label={serviceTitle}
              sub={
                [
                  packageName ? fill(t.booking.form.packageLine, { name: packageName }) : null,
                  hourly
                    ? fill(t.booking.form.hoursLine, {
                        hours: hoursLabel(hourly.hours, t.common),
                        rate: formatLKR(hourly.rate),
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || undefined
              }
            />
            <DetailRow
              icon="calendar_month"
              label={t.booking.ui.scheduledTime}
              sub={`${formatDate(start, locale, { weekday: "long", day: "numeric", month: "short", year: "numeric" })} · ${fill(r.timeRange, {
                start: formatTime(start, locale),
                end: formatTime(end, locale),
              })}`}
            />
            <DetailRow
              icon="location_on"
              label={r.location}
              sub={`${area ?? r.location} · ${r.addressLater}`}
            />
          </RowList>
        </Panel>

        <Panel title={r.youWillEarn}>
          <div className="mt-1.5">
            <PriceRow label={t.booking.pay.jobAmount} value={formatLKR(totalCharged)} />
            <PriceRow label={fill(r.sewaFee, { plan: planLabel })} value={`− ${formatLKR(sellerCommission)}`} />
            <PriceTotal label={r.yourPayout} value={formatLKR(sellerNet)} />
          </div>
        </Panel>

        <Notice icon="info">{fill(r.paidNote, { name: buyerFirstName })}</Notice>

        {approveState.error ? <ErrorLine text={approveState.error} /> : null}
        {declineState.error ? <ErrorLine text={declineState.error} /> : null}

        <div className="mt-1 flex flex-wrap gap-2">
          <form action={approveAction} className="flex-[2]">
            <input type="hidden" name="booking_id" value={bookingId} />
            <Button
              type="submit"
              block
              disabled={approving || declining}
              confirm={{ title: t.ask.acceptJob.title, body: fill(t.ask.acceptJob.body, { name: buyerFirstName }), confirmLabel: r.confirm }}
            >
              {approving ? r.confirming : r.confirm}
            </Button>
          </form>
          <form action={declineAction} className="flex-1">
            <input type="hidden" name="booking_id" value={bookingId} />
            <Button
              type="submit"
              variant="outline"
              block
              className="text-danger"
              disabled={approving || declining}
              confirm={{
                level: 2,
                tone: "danger",
                title: t.ask.declineJob.title,
                body: fill(t.ask.declineJob.body, { name: buyerFirstName }),
                sureBody: t.ask.declineJob.sure,
                confirmLabel: r.decline,
              }}
            >
              {declining ? r.declining : r.decline}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
