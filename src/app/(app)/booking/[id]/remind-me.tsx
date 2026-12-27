"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { fill, formatDate } from "@/i18n/format";
import { cancelReminder, setReminder, type CreditState } from "@/lib/server/credit-actions";
import { ErrorLine, Panel } from "./booking-ui";

const MONTHS = [1, 2, 3, 6, 12] as const;
type Months = (typeof MONTHS)[number];

/**
 * Remind Me on a finished job. The suggestion comes from the service type or
 * category (set in the console); the customer picks any of the five.
 */
export function RemindMe({
  bookingId,
  service,
  suggested,
  reminder,
}: {
  bookingId: string;
  service: string;
  suggested: number | null;
  reminder: { months: number; remind_on: string; status: string } | null;
}) {
  const t = useT();
  const locale = useLocale();
  const c = t.credit;
  const waiting = reminder?.status === "waiting";
  const start = (MONTHS as readonly number[]).includes(reminder?.months ?? 0)
    ? (reminder!.months as Months)
    : (MONTHS as readonly number[]).includes(suggested ?? 0)
      ? (suggested as Months)
      : 3;
  const [months, setMonths] = useState<Months>(start);
  const [editing, setEditing] = useState(!waiting);
  const [setState, setAction, setting] = useActionState<CreditState, FormData>(async (prev, fd) => {
    const res = await setReminder(prev, fd);
    if (res.ok) setEditing(false);
    return res;
  }, {});
  const [cancelState, cancelAction, cancelling] = useActionState<CreditState, FormData>(async (prev, fd) => {
    const res = await cancelReminder(prev, fd);
    if (res.ok) setEditing(true);
    return res;
  }, {});
  const error = setState.error ?? cancelState.error;
  const suggestedLabel =
    suggested && (MONTHS as readonly number[]).includes(suggested)
      ? fill(c.suggested, { months: c.monthsShort[suggested as Months] })
      : null;

  if (waiting && !editing) {
    return (
      <Panel title={c.remindTitle}>
        <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed">
          <Icon name="repeat" className="mt-0.5 flex-none text-base text-success" />
          <span>
            {fill(c.reminderOn, {
              date: formatDate(reminder!.remind_on, locale, { day: "numeric", month: "short", year: "numeric" }),
            })}
          </span>
        </p>
        <form action={cancelAction} className="mt-3 flex gap-2">
          <input type="hidden" name="booking_id" value={bookingId} />
          <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(true)}>
            {c.changeReminder}
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            loading={cancelling}
            disabled={cancelling}
            confirm={{ title: c.askCancelReminder.title, body: c.askCancelReminder.body, confirmLabel: c.cancelReminder }}
          >
            {c.cancelReminder}
          </Button>
        </form>
        {error ? <ErrorLine text={error} className="mt-2.5" /> : null}
      </Panel>
    );
  }

  return (
    <Panel title={c.remindTitle}>
      <form action={setAction}>
        <input type="hidden" name="booking_id" value={bookingId} />
        <input type="hidden" name="months" value={months} />
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{fill(c.remindBody, { service })}</p>
        <div role="radiogroup" aria-label={c.remindTitle} className="mt-3 flex flex-wrap gap-1.5">
          {MONTHS.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={months === m}
              onClick={() => setMonths(m)}
              className={cn(
                "min-h-10 rounded-full border px-3.5 text-[13px] font-extrabold transition-colors",
                months === m
                  ? "border-brand bg-brand-tint text-brand-tint-foreground"
                  : "border-border bg-surface text-foreground hover:bg-hover",
              )}
            >
              {c.monthsShort[m]}
            </button>
          ))}
        </div>
        {suggestedLabel ? <p className="mt-2 text-[11px] font-bold text-muted-foreground">{suggestedLabel}</p> : null}
        {error ? <ErrorLine text={error} className="mt-2.5" /> : null}
        <Button type="submit" block variant="secondary" className="mt-3" loading={setting} disabled={setting}>
          <Icon name="repeat" /> {setting ? c.settingReminder : `${c.setReminder} · ${c.months[months]}`}
        </Button>
      </form>
    </Panel>
  );
}
