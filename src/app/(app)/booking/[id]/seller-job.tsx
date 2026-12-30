"use client";

import { useActionState, useEffect, useState } from "react";
import {
  markArrived,
  verifyStartPin,
  verifyEndPin,
  type JobState,
} from "./seller-actions";
import { CancelForm } from "./cancel-form";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, FieldLabel } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  DetailRow,
  ErrorLine,
  Notice,
  Panel,
  PriceRow,
  PriceTotal,
  RowIcon,
  RowList,
} from "./booking-ui";
import { formatLKR } from "@/lib/pricing";
import { mapsLink } from "@/lib/geo";
import { NotesFrom } from "./job-day";
import type { BookingStatus } from "@/lib/supabase/types";
import { useT, useLocale } from "@/i18n/client";
import { fill, formatDateTime, formatTime } from "@/i18n/format";
import { MarqueeText } from "@/components/ui/marquee-text";
import { getCurrentPosition } from "@/lib/native";

export function SellerJob({
  top,
  beforeArrive,
  photos,
  actions,
  during,
  completedExtras,
  closedNote,
  bookingId,
  status,
  sellerApprovedAt,
  title,
  scheduledAt,
  startedAt,
  location,
  mapPin = null,
  notes,
  totalCharged,
  sellerCommission,
  sellerNet,
  buyerName,
  buyerPhone,
  chatOpen = false,
  review,
  rateCustomer,
  walletStatus,
}: {
  /** Shown first, under the header: a new time waiting for an answer. */
  top?: React.ReactNode;
  /** Before the Arrived button: I Am On My Way. */
  beforeArrive?: React.ReactNode;
  /** Arrived or on the job: before and after photos. */
  photos?: React.ReactNode;
  /** Shown after the step's main button: Running Late, Customer Not Available. */
  actions?: React.ReactNode;
  /** During the job, before the End PIN: hours, more time and extras. */
  during?: React.ReactNode;
  /** A finished job, after the payout: the time charged and extras. */
  completedExtras?: React.ReactNode;
  /** Replaces the plain "closed" line for a cancelled job. */
  closedNote?: string;
  bookingId: string;
  status: BookingStatus;
  sellerApprovedAt: string | null;
  title: string;
  scheduledAt: string;
  startedAt: string | null;
  location: string | null;
  /** The customer's map pin for the address, when they pinned it. */
  mapPin?: { lat: number; lng: number } | null;
  notes: string | null;
  totalCharged?: number;
  sellerCommission?: number;
  sellerNet: number;
  buyerName: string;
  buyerPhone: string | null;
  /** A confirmed booking: the seller can message the customer. */
  chatOpen?: boolean;
  review?: { rating: number; comment: string | null } | null;
  /** After the job: the provider's private rating of the customer. */
  rateCustomer?: React.ReactNode;
  walletStatus?: string | null;
}) {
  const t = useT();
  const j = t.booking.job;
  const locale = useLocale();
  const buyerFirstName = buyerName.split(" ")[0];
  const showBuyerCard = ["accepted", "arrived", "in_progress"].includes(status);

  if (status === "completed") {
    return (
      <CompletedJob
        bookingId={bookingId}
        title={title}
        scheduledAt={scheduledAt}
        location={location}
        buyerName={buyerName}
        totalCharged={totalCharged ?? 0}
        sellerCommission={sellerCommission ?? 0}
        sellerNet={sellerNet}
        review={review ?? null}
        rateCustomer={rateCustomer}
        walletStatus={walletStatus ?? null}
        extras={completedExtras}
      />
    );
  }

  return (
    <div className="pb-24">
      <AppHeader
        title={status === "in_progress" || status === "arrived" ? j.activeJob : j.job}
        subtitle={status === "pending" ? undefined : t.status[status]}
        backHref="/bookings"
        action={chatOpen ? { href: `/chats/start?booking=${bookingId}`, icon: "chat_bubble", label: j.messageCustomer } : undefined}
      />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        {top}
        {showBuyerCard ? (
          <Panel>
            <div className="flex items-center gap-[11px]">
              <Avatar name={buyerName} />
              <div className="min-w-0 flex-1">
                <MarqueeText className="text-[15px] font-extrabold tracking-tight">{buyerName}</MarqueeText>
                <MarqueeText className="text-xs text-muted-foreground">
                  {title}
                  {location ? ` · ${location}` : ""}
                </MarqueeText>
              </div>
              {buyerPhone ? (
                <a
                  href={`tel:${buyerPhone}`}
                  aria-label={buyerPhone}
                  className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
                >
                  <Icon name="call" className="text-lg" />
                </a>
              ) : null}
            </div>
          </Panel>
        ) : (
          <Panel title={title}>
            <RowList className="mt-2.5">
              <DetailRow
                icon="calendar_month"
                label={t.booking.ui.scheduledTime}
                sub={formatDateTime(scheduledAt, locale, { day: "numeric", month: "short", year: "numeric" })}
              />
              {location ? (
                <DetailRow
                  icon="location_on"
                  label={t.booking.ui.serviceAddress}
                  sub={location}
                  end={
                    mapPin ? (
                      <a
                        href={mapsLink(mapPin.lat, mapPin.lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-0.5 text-sm font-extrabold underline underline-offset-2"
                      >
                        {t.setup.openMaps}
                      </a>
                    ) : undefined
                  }
                />
              ) : null}
            </RowList>
            {notes ? <p className="mt-3 text-sm">{notes}</p> : null}
            <PriceTotal label={j.youEarn} value={formatLKR(sellerNet)} />
          </Panel>
        )}

        {showBuyerCard ? <NotesFrom name={buyerFirstName} notes={notes} /> : null}

        {status === "pending" && sellerApprovedAt ? <Notice icon="schedule">{j.waitingPay}</Notice> : null}

        {status === "accepted" ? beforeArrive : null}

        {status === "accepted" ? <ArrivedForm bookingId={bookingId} /> : null}

        {status === "arrived" ? photos : null}

        {status === "arrived" ? (
          <PinForm
            bookingId={bookingId}
            action={verifyStartPin}
            label={j.startPinLabel}
            cta={j.startCta}
          />
        ) : null}

        {status === "in_progress" ? (
          <>
            <LiveTimer startedAt={startedAt} />
            {during}
            {photos}
            <Panel>
              <div className="flex items-center gap-[11px]">
                <RowIcon icon="lock" />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-extrabold tracking-tight">
                    {fill(j.protected, { amount: formatLKR(sellerNet) })}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {fill(j.enterEndPin, { name: buyerFirstName })}
                  </p>
                </div>
              </div>
            </Panel>
            <PinForm
              bookingId={bookingId}
              action={verifyEndPin}
              label={j.endPinLabel}
              cta={j.endCta}
            />
          </>
        ) : null}

        {actions}

        {status === "cancelled" || status === "declined" ? (
          <Notice tone={closedNote ? "warning" : "danger"} icon={closedNote ? "receipt_long" : "cancel"}>
            {closedNote ?? j.closed}
          </Notice>
        ) : null}
        {status === "cancelled" ? rateCustomer : null}

        {status === "accepted" || status === "arrived" ? (
          <div className="mt-2">
            <CancelForm bookingId={bookingId} note={j.sellerCancelNote} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function LiveTimer({ startedAt }: { startedAt: string | null }) {
  const t = useT();
  const locale = useLocale();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const startMs = startedAt ? new Date(startedAt).getTime() : now;
  const elapsedSec = Math.max(0, Math.floor((now - startMs) / 1000));
  const h = Math.floor(elapsedSec / 3600);
  const m = Math.floor((elapsedSec % 3600) / 60);
  const s = elapsedSec % 60;
  const label = `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  return (
    <Panel>
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-success motion-safe:animate-pulse" />
            <span className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">
              {t.status.in_progress}
            </span>
          </span>
          <p suppressHydrationWarning className="mt-1 text-[34px] font-extrabold leading-none tracking-tight tabular-nums">
            {label}
          </p>
        </div>
        {startedAt ? (
          <div className="flex flex-col items-end gap-1.5 text-right">
            <p className="text-xs text-muted-foreground">
              {fill(t.booking.job.started, {
                time: formatTime(startedAt, locale),
              })}
            </p>
            <Badge variant="success">
              <Icon name="lock_open" />
              {t.booking.job.startVerified}
            </Badge>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

function ArrivedForm({ bookingId }: { bookingId: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<JobState, FormData>(
    markArrived,
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="booking_id" value={bookingId} />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button
        type="submit"
        block
        disabled={pending}
        confirm={{ title: t.ask.arrived.title, body: t.ask.arrived.body, confirmLabel: t.booking.job.arrived }}
      >
        <Icon name="location_on" />
        {pending ? t.booking.form.pleaseWait : t.booking.job.arrived}
      </Button>
    </form>
  );
}

function PinForm({
  bookingId,
  action,
  label,
  cta,
}: {
  bookingId: string;
  action: (prev: JobState, formData: FormData) => Promise<JobState>;
  label: string;
  cta: string;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState<JobState, FormData>(
    action,
    {},
  );
  // Where the PIN is entered, if the phone allows it: proof the seller was there.
  const [spot, setSpot] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    getCurrentPosition(
      (p) => setSpot({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 15_000 },
    );
  }, []);
  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <FieldLabel htmlFor="pin">
        {label}
      </FieldLabel>
      <input type="hidden" name="booking_id" value={bookingId} />
      {spot ? (
        <>
          <input type="hidden" name="lat" value={spot.lat} />
          <input type="hidden" name="lng" value={spot.lng} />
          <input type="hidden" name="accuracy" value={spot.accuracy} />
        </>
      ) : null}
      <Input
        id="pin"
        name="pin"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={6}
        autoComplete="one-time-code"
        placeholder={t.booking.job.pinPlaceholder}
        required
        className="min-h-[52px] text-center text-xl font-extrabold tracking-[0.3em] tabular-nums placeholder:text-sm placeholder:tracking-normal"
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button type="submit" block disabled={pending}>
        {pending ? t.booking.job.verifying : cta}
      </Button>
      <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
        <Icon name="location_on" className="mt-px flex-none text-[14px]" />
        {t.setup.pinPlaceNote}
      </p>
    </form>
  );
}

function CompletedJob({
  bookingId,
  title,
  scheduledAt,
  location,
  buyerName,
  totalCharged,
  sellerCommission,
  sellerNet,
  review,
  rateCustomer,
  walletStatus,
  extras,
}: {
  bookingId: string;
  title: string;
  scheduledAt: string;
  location: string | null;
  buyerName: string;
  totalCharged: number;
  sellerCommission: number;
  sellerNet: number;
  review: { rating: number; comment: string | null } | null;
  rateCustomer?: React.ReactNode;
  walletStatus: string | null;
  extras?: React.ReactNode;
}) {
  const t = useT();
  const j = t.booking.job;
  const locale = useLocale();
  const ref = `SW-${bookingId.slice(0, 5).toUpperCase()}`;
  const badge =
    walletStatus === "withdrawn"
      ? { label: j.paidOut, sub: j.paidOutSub, variant: "success" as const }
      : walletStatus === "available"
        ? { label: j.available, sub: j.availableSub, variant: "solid" as const }
        : { label: j.onHold, sub: j.onHoldSub, variant: "warning" as const };

  return (
    <div className="pb-24">
      <AppHeader title={j.jobDetails} backHref="/bookings" />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <section
          className={cn(
            "rounded-xl border p-3.5",
            walletStatus === "available" ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-extrabold">{j.youEarned}</p>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
          <p className="mt-1.5 text-[31px] font-extrabold leading-none tracking-tight tabular-nums">
            {formatLKR(sellerNet)}
          </p>
          <p className={cn("mt-1.5 text-xs", walletStatus === "available" ? "" : "text-muted-foreground")}>
            {badge.sub}
          </p>
        </section>

        <Panel title={title}>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {buyerName} · #{ref}
          </p>
          <RowList className="mt-2.5">
            <DetailRow
              icon="calendar_month"
              label={t.booking.ui.scheduledTime}
              sub={formatDateTime(scheduledAt, locale, { day: "numeric", month: "short", year: "numeric" })}
            />
            {location ? (
              <DetailRow icon="location_on" label={t.booking.ui.serviceAddress} sub={location} />
            ) : null}
          </RowList>
        </Panel>

        {review ? (
          <Notice>
            <span className="flex gap-0.5" aria-label={`${review.rating} / 5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Icon
                  key={n}
                  name="star"
                  filled={n <= review.rating}
                  className={n <= review.rating ? "star-on text-lg" : "text-lg text-border-strong"}
                />
              ))}
            </span>
            {review.comment ? (
              <span className="mt-1.5 block text-sm text-foreground">&ldquo;{review.comment}&rdquo;</span>
            ) : null}
            <span className="mt-0.5 block font-extrabold">{buyerName.split(" ")[0]}</span>
          </Notice>
        ) : null}

        {rateCustomer}

        <Panel title={j.payoutBreakdown}>
          <div className="mt-1.5">
            <PriceRow label={j.jobTotal} value={formatLKR(totalCharged)} />
            <PriceRow label={j.sewaFee} value={`− ${formatLKR(sellerCommission)}`} />
            <PriceTotal label={t.booking.request.yourPayout} value={formatLKR(sellerNet)} />
          </div>
        </Panel>

        {extras}
      </div>
    </div>
  );
}
