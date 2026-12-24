"use client";

import { StateNote } from "@/components/ui/state-artwork";
import { useActionState, useEffect, useMemo, useState } from "react";
import { addHoliday, removeHoliday, saveWorkingHours, type HoursState } from "./actions";
import { Button } from "@/components/ui/button";
import { ButtonBase } from "@/components/ui/button-base";
import { Field, Input, Select } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { ErrorLine, Notice, Panel } from "@/app/(app)/booking/[id]/booking-ui";
import { useT, useLocale } from "@/i18n/client";
import { dateTag, fill, timeTag } from "@/i18n/format";
import {
  SERVICE_CLOSE,
  SERVICE_OPEN,
  WEEKDAYS,
  halfHours,
  isoDay,
  toMinutes,
  type Holiday,
  type WorkingHours,
} from "@/lib/service-hours";
import { cn } from "@/lib/utils";
import { MarqueeText } from "@/components/ui/marquee-text";

const TIMES = halfHours(SERVICE_OPEN, SERVICE_CLOSE);

export function HoursForm({ workingHours, holidays }: { workingHours: WorkingHours; holidays: Holiday[] }) {
  const t = useT();
  const w = t.seller.hours;
  const locale = useLocale();
  const tag = dateTag(locale);
  const clock = timeTag(locale);
  const [week, setWeek] = useState(workingHours);
  const [state, action, pending] = useActionState<HoursState, FormData>(saveWorkingHours, {});
  const [away, awayAction, adding] = useActionState<HoursState, FormData>(addHoliday, {});

  useEffect(() => {
    if (state.saved) toast(w.saved);
  }, [state, w.saved]);

  const dayName = useMemo(
    // 4 January 2026 was a Sunday, so day "0" is 4 January.
    () => (d: string) => new Date(2026, 0, 4 + Number(d)).toLocaleDateString(tag, { weekday: "long" }),
    [tag],
  );
  const timeLabel = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return new Date(2026, 0, 1, h, m).toLocaleTimeString(clock, { hour: "numeric", minute: "2-digit" });
  };
  const dayLabel = (day: string) =>
    new Date(`${day}T00:00:00`).toLocaleDateString(tag, { day: "numeric", month: "short", year: "numeric" });
  const rangeLabel = (h: Holiday) =>
    h.starts_on === h.ends_on ? dayLabel(h.starts_on) : fill(w.range, { from: dayLabel(h.starts_on), to: dayLabel(h.ends_on) });
  const today = isoDay(new Date());

  const setDay = (d: string, v: WorkingHours[string]) => setWeek((prev) => ({ ...prev, [d]: v }));

  return (
    <div className="flex flex-col gap-4">
      <form action={action}>
        <Panel title={w.weekTitle}>
          <ul className="mt-2 flex flex-col divide-y divide-border">
            {WEEKDAYS.map((d) => {
              const h = week[d];
              return (
                <li key={d} className="py-3">
                  <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-extrabold">{dayName(d)}</span>
                      <span className="block text-xs text-muted-foreground">{h ? w.working : w.dayOff}</span>
                    </span>
                    <input
                      type="checkbox"
                      name={`on_${d}`}
                      checked={Boolean(h)}
                      onChange={(e) => setDay(d, e.target.checked ? { open: SERVICE_OPEN, close: SERVICE_CLOSE } : null)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "relative h-7 w-12 flex-none rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-control",
                        h ? "bg-control" : "bg-surface-muted",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-1 h-5 w-5 rounded-full bg-surface shadow transition-all",
                          h ? "left-6" : "left-1",
                        )}
                      />
                    </span>
                  </label>
                  {h ? (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Field label={w.from} htmlFor={`open_${d}`}>
                        <Select
                          id={`open_${d}`}
                          name={`open_${d}`}
                          value={h.open}
                          onChange={(e) => {
                            const open = e.target.value;
                            const close =
                              toMinutes(h.close) - toMinutes(open) < 60
                                ? (TIMES.find((x) => toMinutes(x) >= toMinutes(open) + 60) ?? SERVICE_CLOSE)
                                : h.close;
                            setDay(d, { open, close });
                          }}
                        >
                          {TIMES.filter((x) => toMinutes(x) <= toMinutes(SERVICE_CLOSE) - 60).map((x) => (
                            <option key={x} value={x}>
                              {timeLabel(x)}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label={w.to} htmlFor={`close_${d}`}>
                        <Select
                          id={`close_${d}`}
                          name={`close_${d}`}
                          value={h.close}
                          onChange={(e) => setDay(d, { open: h.open, close: e.target.value })}
                        >
                          {TIMES.filter((x) => toMinutes(x) >= toMinutes(h.open) + 60).map((x) => (
                            <option key={x} value={x}>
                              {timeLabel(x)}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Notice icon="schedule" className="mt-2">
            {w.serviceDay} {w.existingNote}
          </Notice>
        </Panel>
        {state.error ? <ErrorLine text={state.error} className="mt-3" /> : null}
        <Button
          type="submit"
          block
          disabled={pending}
          className="mt-3"
          confirm={{ title: t.ask.saveHours.title, body: t.ask.saveHours.body, confirmLabel: w.save }}
        >
          {pending ? w.saving : w.save}
        </Button>
      </form>

      <Panel title={w.awayTitle}>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{w.awayIntro}</p>
        {holidays.length ? (
          <ul className="mt-3 flex flex-col gap-2">
            {holidays.map((h) => (
              <li key={h.id} className="flex items-center gap-3 rounded-lg bg-surface-muted py-1 pl-3 pr-1">
                <Icon name="event_busy" className="flex-none text-lg text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-extrabold">{rangeLabel(h)}</span>
                  {h.note ? <MarqueeText className="text-xs text-muted-foreground">{h.note}</MarqueeText> : null}
                </span>
                <form action={removeHoliday}>
                  <input type="hidden" name="id" value={h.id} />
                  <ButtonBase
                    type="submit"
                    aria-label={fill(w.removeAway, { dates: rangeLabel(h) })}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-hover"
                    confirm={{
                      tone: "danger",
                      title: t.ask.awayRemove.title,
                      body: `${rangeLabel(h)}. ${t.ask.awayRemove.body}`,
                      confirmLabel: t.ask.awayRemove.ok,
                    }}
                  >
                    <Icon name="close" className="text-lg" />
                  </ButtonBase>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <StateNote artwork="bookings" size={44}><p>{w.noAway}</p></StateNote>
        )}

        <form action={awayAction} className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
          <div className="grid grid-cols-2 gap-2">
            <Field label={w.awayFrom} htmlFor="starts_on">
              <Input id="starts_on" name="starts_on" type="date" min={today} required />
            </Field>
            <Field label={w.awayTo} htmlFor="ends_on">
              <Input id="ends_on" name="ends_on" type="date" min={today} />
            </Field>
          </div>
          <Field label={w.awayNote} htmlFor="note">
            <Input id="note" name="note" maxLength={80} placeholder={w.awayNotePlaceholder} />
          </Field>
          {away.error ? <ErrorLine text={away.error} /> : null}
          <Button
            type="submit"
            variant="secondary"
            block
            disabled={adding}
            confirm={{ title: t.ask.awayAdd.title, body: t.ask.awayAdd.body, confirmLabel: w.addAway }}
          >
            <Icon name="add" />
            {adding ? w.adding : w.addAway}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
