"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Field, Input } from "@/components/ui/input";
import { MAX_EXTRA, MIN_EXTRA, MORE_TIME_OPTIONS, billedHours, computeFees, formatLKR } from "@/lib/pricing";
import type { BookingCharge } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill, hoursLabel } from "@/i18n/format";
import { ErrorLine, Notice, Panel, PriceRow, SlotChips } from "./booking-ui";
import {
  declineCharge,
  requestExtra,
  requestMoreTime,
  withdrawCharge,
  type ChargeState,
} from "./charge-actions";

export type ChargeRow = Pick<
  BookingCharge,
  "id" | "kind" | "title" | "hours" | "total" | "status" | "service_amount" | "seller_net"
>;

/** Minutes since a time, refreshed every 15 seconds. */
function useMinutesSince(from: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return from ? Math.max(0, Math.floor((now - new Date(from).getTime()) / 60_000)) : 0;
}

/** "2 h 10 min" in the reader's language. */
function useDuration() {
  const c = useT().booking.charges;
  return (minutes: number) => fill(c.minutes, { h: Math.floor(minutes / 60), m: minutes % 60 });
}

/** What a charge is: "More time: 1 hour" or the extra's title. */
function useChargeLabel() {
  const t = useT();
  return (c: Pick<ChargeRow, "kind" | "title" | "hours">) =>
    c.kind === "time" ? fill(t.booking.charges.moreTime, { hours: hoursLabel(Number(c.hours), t.common) }) : (c.title ?? "");
}

/**
 * An hourly job while it runs: time used so far, the hours paid for, and what
 * would be charged if it ended now (the same rule as complete_booking()).
 * The seller already sees a running clock, so they get the lines only.
 */
export function HourlyStatus({
  startedAt,
  paidHours,
  minHours,
  showClock,
  seller = false,
}: {
  startedAt: string | null;
  paidHours: number;
  minHours: number;
  showClock: boolean;
  seller?: boolean;
}) {
  const t = useT();
  const c = t.booking.charges;
  const minutes = useMinutesSince(startedAt);
  const duration = useDuration();
  const charged = billedHours(minutes, minHours, paidHours);
  const over = minutes > paidHours * 60;

  return (
    <Panel>
      {showClock ? (
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">{c.timeUsed}</span>
            <p suppressHydrationWarning className="mt-1 text-[28px] font-extrabold leading-none tracking-tight tabular-nums">
              {duration(minutes)}
            </p>
          </div>
          <Badge variant="info">
            <Icon name="schedule" />
            {fill(c.paidFor, { hours: hoursLabel(paidHours, t.common) })}
          </Badge>
        </div>
      ) : null}
      <div className={showClock ? "mt-3" : undefined}>
        {!showClock ? (
          <PriceRow label={c.billPaidFor} value={hoursLabel(paidHours, t.common)} />
        ) : null}
        <PriceRow label={c.chargedNow} value={hoursLabel(charged, t.common)} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {fill(c.rounding, { min: hoursLabel(minHours, t.common) })}
      </p>
      {seller && over ? (
        <Notice tone="warning" icon="more_time" className="mt-3">
          {c.overPaid}
        </Notice>
      ) : null}
    </Panel>
  );
}

/** Buyer: the seller asks for more time or an extra. Approve by paying, or decline. */
export function ChargeRequest({
  bookingId,
  charge,
  sellerName,
}: {
  bookingId: string;
  charge: ChargeRow;
  sellerName: string;
}) {
  const t = useT();
  const c = t.booking.charges;
  const [state, formAction, pending] = useActionState<ChargeState, FormData>(declineCharge, {});
  if (state.ok) return null;
  const amount = formatLKR(Number(charge.total));
  const isTime = charge.kind === "time";

  return (
    <section className="rounded-xl border border-warning-bg bg-warning-bg p-3.5" aria-live="polite">
      <p className="flex items-center gap-2 text-[17px] font-extrabold leading-tight text-warning">
        <Icon name={isTime ? "more_time" : "add_box"} className="text-[18px]" />
        {isTime ? c.timeTitle : c.extraTitle}
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed">
        {isTime
          ? fill(c.timeBody, { name: sellerName, hours: hoursLabel(Number(charge.hours), t.common), amount })
          : fill(c.extraBody, { name: sellerName, amount, title: charge.title ?? "" })}
      </p>
      {state.error ? <ErrorLine text={state.error} className="mt-2" /> : null}
      <div className="mt-3 flex flex-col gap-2">
        <Link href={`/pay/charge/${charge.id}`} className={cn(buttonVariants({ variant: "primary", block: true }))}>
          <Icon name="lock" />
          {fill(c.approvePay, { amount })}
        </Link>
        <form action={formAction}>
          <input type="hidden" name="booking_id" value={bookingId} />
          <input type="hidden" name="charge_id" value={charge.id} />
          <Button
            type="submit"
            variant="outline"
            block
            disabled={pending}
            confirm={{ tone: "danger", title: t.ask.chargeDecline.title, body: fill(t.ask.chargeDecline.body, { name: sellerName }), confirmLabel: c.decline }}
          >
            {pending ? c.declining : c.decline}
          </Button>
        </form>
      </div>
    </section>
  );
}

/**
 * Seller, during a job: a request waiting for the customer (with Withdraw),
 * or the two ways to ask: more time (hourly jobs) and an extra.
 */
export function SellerCharges({
  bookingId,
  buyerName,
  hourly,
  hourlyRate,
  commissionRate,
  open,
}: {
  bookingId: string;
  buyerName: string;
  hourly: boolean;
  hourlyRate: number | null;
  commissionRate: number;
  open: ChargeRow | null;
}) {
  const t = useT();
  const c = t.booking.charges;
  const [panel, setPanel] = useState<"time" | "extra" | null>(null);

  if (open) return <WaitingCharge bookingId={bookingId} buyerName={buyerName} charge={open} />;

  return (
    <div className="flex flex-col gap-[11px]">
      {hourly ? (
        panel === "time" ? (
          <MoreTimeForm
            bookingId={bookingId}
            commissionRate={commissionRate}
            hourlyRate={hourlyRate ?? undefined}
            onClose={() => setPanel(null)}
          />
        ) : (
          <Button type="button" variant="outline" block onClick={() => setPanel("time")}>
            <Icon name="more_time" />
            {c.askTime}
          </Button>
        )
      ) : null}
      {panel === "extra" ? (
        <ExtraForm bookingId={bookingId} commissionRate={commissionRate} onClose={() => setPanel(null)} />
      ) : (
        <Button type="button" variant="outline" block onClick={() => setPanel("extra")}>
          <Icon name="add_box" />
          {c.addExtra}
        </Button>
      )}
    </div>
  );
}

function WaitingCharge({ bookingId, buyerName, charge }: { bookingId: string; buyerName: string; charge: ChargeRow }) {
  const t = useT();
  const c = t.booking.charges;
  const [state, formAction, pending] = useActionState<ChargeState, FormData>(withdrawCharge, {});
  if (state.ok) return null;
  const amount = formatLKR(Number(charge.total));
  return (
    <section className="rounded-xl border border-info-bg bg-info-bg p-3.5" aria-live="polite">
      <p className="flex items-center gap-2 text-[17px] font-extrabold leading-tight text-info">
        <Icon name="schedule" className="text-[18px]" />
        {fill(c.waitingTitle, { name: buyerName.split(" ")[0] })}
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed">
        {charge.kind === "time"
          ? fill(c.waitingTime, { hours: hoursLabel(Number(charge.hours), t.common), amount })
          : fill(c.waitingExtra, { title: charge.title ?? "", amount })}
      </p>
      {state.error ? <ErrorLine text={state.error} className="mt-2" /> : null}
      <form action={formAction} className="mt-3">
        <input type="hidden" name="booking_id" value={bookingId} />
        <input type="hidden" name="charge_id" value={charge.id} />
        <Button
          type="submit"
          variant="outline"
          block
          disabled={pending}
          confirm={{ title: t.ask.chargeWithdraw.title, body: t.ask.chargeWithdraw.body, confirmLabel: c.withdraw }}
        >
          {pending ? c.withdrawing : c.withdraw}
        </Button>
      </form>
    </section>
  );
}

/** What the customer pays and what the seller gets, before sending. */
function Split({ amount, commissionRate }: { amount: number; commissionRate: number }) {
  const c = useT().booking.charges;
  if (!(amount > 0)) return null;
  const fees = computeFees(amount, commissionRate);
  return (
    <Notice icon="info">
      {fill(c.customerPays, { amount: formatLKR(fees.totalCharged), share: formatLKR(fees.sellerNet) })}
    </Notice>
  );
}

function FormShell({
  title,
  body,
  action,
  bookingId,
  onClose,
  canSend,
  children,
}: {
  title: string;
  body: string;
  action: (prev: ChargeState, formData: FormData) => Promise<ChargeState>;
  bookingId: string;
  onClose: () => void;
  canSend: boolean;
  children: React.ReactNode;
}) {
  const t = useT();
  const c = t.booking.charges;
  const [state, formAction, pending] = useActionState<ChargeState, FormData>(action, {});
  if (state.ok) return null;
  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <div>
        <h3 className="text-[17px] tracking-tight">{title}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
      </div>
      {children}
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="flex-1 rounded-xl"
          disabled={pending || !canSend}
          confirm={{ title: t.ask.chargeSend.title, body: t.ask.chargeSend.body, confirmLabel: c.send }}
        >
          {pending ? c.sending : c.send}
        </Button>
        <Button type="button" variant="outline" className="flex-1 rounded-xl" disabled={pending} onClick={onClose}>
          {c.cancel}
        </Button>
      </div>
    </form>
  );
}

function MoreTimeForm({
  bookingId,
  commissionRate,
  hourlyRate,
  onClose,
}: {
  bookingId: string;
  commissionRate: number;
  hourlyRate?: number;
  onClose: () => void;
}) {
  const t = useT();
  const c = t.booking.charges;
  const [hours, setHours] = useState<string | null>(null);
  return (
    <FormShell
      title={c.askTime}
      body={c.askTimeBody}
      action={requestMoreTime}
      bookingId={bookingId}
      onClose={onClose}
      canSend={Boolean(hours)}
    >
      <input type="hidden" name="hours" value={hours ?? ""} />
      <SlotChips
        label={c.howMuch}
        slots={MORE_TIME_OPTIONS.map(String)}
        value={hours}
        onPick={setHours}
        format={(h) => hoursLabel(Number(h), t.common)}
      />
      {hours && hourlyRate ? <Split amount={hourlyRate * Number(hours)} commissionRate={commissionRate} /> : null}
    </FormShell>
  );
}

function ExtraForm({
  bookingId,
  commissionRate,
  onClose,
}: {
  bookingId: string;
  commissionRate: number;
  onClose: () => void;
}) {
  const c = useT().booking.charges;
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const value = Number(amount);
  const valid = title.trim().length >= 3 && value >= MIN_EXTRA && value <= MAX_EXTRA;
  return (
    <FormShell
      title={c.addExtra}
      body={c.addExtraBody}
      action={requestExtra}
      bookingId={bookingId}
      onClose={onClose}
      canSend={valid}
    >
      <Field label={c.extraFor} htmlFor="extra-title">
        <Input
          id="extra-title"
          name="title"
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={c.extraForPlaceholder}
        />
      </Field>
      <Field label={c.extraAmount} htmlFor="extra-amount">
        <Input
          id="extra-amount"
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          maxLength={10}
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="1500"
        />
      </Field>
      <Split amount={value >= MIN_EXTRA && value <= MAX_EXTRA ? value : 0} commissionRate={commissionRate} />
    </FormShell>
  );
}

/** Every request on the job and what became of it (the open one is shown on its own). */
export function ChargeList({ charges, seller = false }: { charges: ChargeRow[]; seller?: boolean }) {
  const t = useT();
  const c = t.booking.charges;
  const label = useChargeLabel();
  const shown = charges.filter((x) => x.status !== "requested");
  if (shown.length === 0) return null;
  const variant = { paid: "success", declined: "danger", withdrawn: "neutral", expired: "neutral", requested: "warning" } as const;
  return (
    <Panel title={c.listTitle}>
      <ul className="mt-1.5">
        {shown.map((x) => (
          <li key={x.id} className="flex min-h-[48px] items-center gap-3 border-b border-border py-2 last:border-b-0">
            <Icon name={x.kind === "time" ? "more_time" : "add_box"} className="flex-none text-[17px] text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-[13px] font-extrabold">{label(x)}</span>
              <Badge variant={variant[x.status]} className="mt-1">
                {c.status[x.status]}
              </Badge>
            </span>
            <span
              className={cn(
                "flex-none text-[13px] font-extrabold tabular-nums",
                x.status !== "paid" && "text-muted-foreground line-through",
              )}
            >
              {formatLKR(Number(seller ? x.seller_net : x.total))}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** A finished hourly job: time worked, hours paid for and charged, and the refund. */
export function HourlyBill({
  workedMinutes,
  paidHours,
  billedHours: charged,
  refund,
  seller = false,
}: {
  workedMinutes: number | null;
  paidHours: number;
  billedHours: number;
  refund: number;
  seller?: boolean;
}) {
  const t = useT();
  const c = t.booking.charges;
  const duration = useDuration();
  return (
    <Panel title={c.billTitle}>
      <div className="mt-1.5">
        {workedMinutes !== null ? <PriceRow label={c.billWorked} value={duration(workedMinutes)} /> : null}
        <PriceRow label={c.billPaidFor} value={hoursLabel(paidHours, t.common)} />
        <PriceRow label={c.billCharged} value={hoursLabel(charged, t.common)} />
        {!seller && refund > 0 ? <PriceRow label={c.billRefund} value={formatLKR(refund)} /> : null}
      </div>
    </Panel>
  );
}
