"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { useT, useLocale } from "@/i18n/client";
import { fill, formatDate, formatDateTime, formatTime } from "@/i18n/format";
import { ErrorLine, Notice, Panel, SlotChips } from "./booking-ui";
import {
  answerTimeChange,
  confirmJobDone,
  providerDidNotCome,
  type ActionState,
} from "./booking-actions";
import { customerNotAvailable, reportRunningLate } from "./seller-actions";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** The time now, refreshed every half minute so buttons unlock on time. */
function useNow(every = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

/**
 * A button that opens a short confirmation before calling the server. Used
 * for every step that ends or changes a booking, so a stray tap never does.
 */
function ConfirmAction({
  bookingId,
  action,
  open,
  title,
  body,
  confirm,
  keep,
  tone = "primary",
  icon,
}: {
  bookingId: string;
  action: Action;
  open: string;
  title: string;
  body: string;
  confirm: string;
  keep: string;
  tone?: "primary" | "destructive";
  icon: string;
}) {
  const w = useT().booking.endings;
  const [shown, setShown] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, {});

  if (state.ok) return null;

  if (!shown) {
    return (
      <Button
        type="button"
        variant="outline"
        block
        className={tone === "destructive" ? "text-danger" : undefined}
        onClick={() => setShown(true)}
      >
        <Icon name={icon} />
        {open}
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <div className="flex items-center gap-2.5">
        <StateArtwork name={tone === "destructive" ? "cancel" : "bookings"} size={40} />
        <h3 className="text-[17px] tracking-tight">{title}</h3>
      </div>
      <Notice icon="info">{body}</Notice>
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant={tone} className="flex-1 rounded-xl" disabled={pending}>
          {pending ? w.pleaseWait : confirm}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1 rounded-xl"
          disabled={pending}
          onClick={() => setShown(false)}
        >
          {keep}
        </Button>
      </div>
    </form>
  );
}

/**
 * Seller, before arriving: tell the customer you are running late. Shown from
 * 3 hours before the time until 15 minutes after it, once.
 */
export function RunningLate({
  bookingId,
  buyerName,
  scheduledAt,
  lateEtaAt,
}: {
  bookingId: string;
  buyerName: string;
  scheduledAt: string;
  lateEtaAt: string | null;
}) {
  const w = useT().booking.endings;
  const locale = useLocale();
  const now = useNow();
  const [shown, setShown] = useState(false);
  const [minutes, setMinutes] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(reportRunningLate, {});

  if (lateEtaAt) {
    return (
      <Notice tone="warning" icon="schedule">
        {fill(w.lateSent, { name: buyerName, time: formatTime(lateEtaAt, locale) })}
      </Notice>
    );
  }
  if (state.ok) return null;
  const at = new Date(scheduledAt).getTime();
  if (now < at - 3 * 3600_000 || now > at + 15 * 60_000) return null;

  if (!shown) {
    return (
      <Button type="button" variant="outline" block onClick={() => setShown(true)}>
        <Icon name="schedule" />
        {w.lateOpen}
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="minutes" value={minutes ?? ""} />
      <h3 className="text-[17px] tracking-tight">{w.lateTitle}</h3>
      <Notice icon="info">{fill(w.lateBody, { name: buyerName })}</Notice>
      <SlotChips
        label={w.latePick}
        slots={["15", "30", "45", "60"]}
        value={minutes}
        onPick={setMinutes}
        format={(m) => fill(w.lateMinutes, { minutes: m })}
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="flex-1 rounded-xl" disabled={pending || !minutes}>
          {pending ? w.lateSending : w.lateSend}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1 rounded-xl"
          disabled={pending}
          onClick={() => setShown(false)}
        >
          {w.lateKeep}
        </Button>
      </div>
    </form>
  );
}

/**
 * Seller, arrived but not started: the customer is not there. The button
 * unlocks 30 minutes after the arrival or the booked time, whichever is later.
 */
export function CustomerAbsent({
  bookingId,
  buyerName,
  from,
  refund,
  share,
}: {
  bookingId: string;
  buyerName: string;
  from: string;
  refund: number;
  share: number;
}) {
  const w = useT().booking.endings;
  const locale = useLocale();
  const now = useNow();
  if (now < new Date(from).getTime()) {
    return (
      <Notice icon="hourglass_top">
        {fill(w.absentWait, { name: buyerName, time: formatTime(from, locale) })}
      </Notice>
    );
  }
  return (
    <ConfirmAction
      bookingId={bookingId}
      action={customerNotAvailable}
      open={w.absentOpen}
      title={w.absentTitle}
      body={fill(w.absentBody, { name: buyerName, refund: formatLKR(refund), share: formatLKR(share) })}
      confirm={w.absentConfirm}
      keep={w.absentKeep}
      tone="destructive"
      icon="person_off"
    />
  );
}

/**
 * Buyer, confirmed and not arrived: the provider is late or has not come.
 * Free cancellation is offered by the cancel form; this adds the warning and,
 * 30 minutes after the time, Provider Did Not Come.
 */
export function ProviderLate({
  bookingId,
  sellerName,
  due,
  lateEtaAt,
  total,
}: {
  bookingId: string;
  sellerName: string;
  due: string;
  lateEtaAt: string | null;
  total: number;
}) {
  const w = useT().booking.endings;
  const locale = useLocale();
  const now = useNow();
  const dueMs = new Date(due).getTime();
  const reportFrom = new Date(dueMs + 30 * 60_000);
  const overdue = now > dueMs + 15 * 60_000;
  const canReport = now >= reportFrom.getTime();

  if (!lateEtaAt && !overdue) return null;

  return (
    <>
      <Notice tone="warning" icon="schedule">
        {lateEtaAt && !overdue
          ? fill(w.sellerLate, { name: sellerName, time: formatTime(lateEtaAt, locale) })
          : fill(w.sellerOverdue, { name: sellerName })}
        {!canReport ? (
          <span className="mt-1 block">{fill(w.noShowFrom, { time: formatTime(reportFrom, locale) })}</span>
        ) : null}
      </Notice>
      {canReport ? (
        <ConfirmAction
          bookingId={bookingId}
          action={providerDidNotCome}
          open={w.noShowOpen}
          title={w.noShowTitle}
          body={fill(w.noShowBody, { amount: formatLKR(total) })}
          confirm={w.noShowConfirm}
          keep={w.noShowKeep}
          tone="destructive"
          icon="person_off"
        />
      ) : null}
    </>
  );
}

/** Buyer, job started: confirm it is done when the End PIN was not used. */
export function ConfirmDone({ bookingId, sellerName }: { bookingId: string; sellerName: string }) {
  const w = useT().booking.endings;
  return (
    <Panel title={w.doneTitle}>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {fill(w.doneBody, { name: sellerName })}
      </p>
      <div className="mt-3">
        <ConfirmAction
          bookingId={bookingId}
          action={confirmJobDone}
          open={w.doneOpen}
          title={w.doneTitle}
          body={fill(w.doneConfirmBody, { name: sellerName })}
          confirm={w.doneConfirm}
          keep={w.doneKeep}
          icon="task_alt"
        />
      </div>
    </Panel>
  );
}

/**
 * A new time waiting for an answer. The person who asked sees that it is
 * waiting; the other person accepts or declines it.
 */
export function TimeChange({
  bookingId,
  answering,
  otherName,
  currentAt,
  proposedAt,
  note,
}: {
  bookingId: string;
  answering: boolean;
  otherName: string;
  currentAt: string;
  proposedAt: string;
  note: string | null;
}) {
  const w = useT().booking.endings;
  const locale = useLocale();
  const now = useNow();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(answerTimeChange, {});
  const [choice, setChoice] = useState<"accept" | "decline" | null>(null);
  const opts = { weekday: "short", day: "numeric", month: "short" } as const;

  if (!answering) {
    return (
      <Notice tone="info" icon="calendar_month">
        {fill(w.timeWaiting, { date: formatDateTime(proposedAt, locale, opts), name: otherName })}
      </Notice>
    );
  }
  if (state.ok) return null;
  const tooSoon = new Date(proposedAt).getTime() < now + 3600_000;

  return (
    <form action={formAction} className="rounded-xl border border-info-bg bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <p className="flex items-center gap-2 text-[17px] font-extrabold leading-tight text-info">
        <Icon name="calendar_month" className="text-[18px]" />
        {w.timeTitle}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{fill(w.timeAsked, { name: otherName })}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="rounded-lg bg-surface-muted p-2.5">
          <dt className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">{w.timeNow}</dt>
          <dd className="mt-0.5 text-muted-foreground">
            <span className="block text-[13px] font-extrabold">{formatDate(currentAt, locale, opts)}</span>
            <span className="block text-xs">{formatTime(currentAt, locale)}</span>
          </dd>
        </div>
        <div className="rounded-lg bg-info-bg p-2.5">
          <dt className="text-[11px] font-extrabold uppercase tracking-[.03em] text-info">{w.timeNew}</dt>
          <dd className="mt-0.5">
            <span className="block text-[13px] font-extrabold">{formatDate(proposedAt, locale, opts)}</span>
            <span className="block text-xs">{formatTime(proposedAt, locale)}</span>
          </dd>
        </div>
      </dl>
      {note ? (
        <p className="mt-3 text-sm [overflow-wrap:anywhere]">
          <span className="font-extrabold">{w.timeNote}: </span>
          {note}
        </p>
      ) : null}
      {tooSoon ? <p className="mt-3 text-xs text-muted-foreground">{w.timeTooSoon}</p> : null}
      {state.error ? <ErrorLine text={state.error} className="mt-3" /> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {!tooSoon ? (
          <Button
            type="submit"
            name="answer"
            value="accept"
            className="flex-1 rounded-xl"
            disabled={pending}
            onClick={() => setChoice("accept")}
          >
            {pending && choice === "accept" ? w.pleaseWait : w.timeAccept}
          </Button>
        ) : null}
        <Button
          type="submit"
          name="answer"
          value="decline"
          variant="outline"
          className="flex-1 rounded-xl"
          disabled={pending}
          onClick={() => setChoice("decline")}
        >
          {pending && choice === "decline" ? w.pleaseWait : w.timeDecline}
        </Button>
      </div>
    </form>
  );
}
