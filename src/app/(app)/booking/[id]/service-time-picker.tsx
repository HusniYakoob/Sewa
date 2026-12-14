"use client";

import { useMemo, useState } from "react";
import { CalendarCard, Notice, SlotChips } from "./booking-ui";
import { useT, useLocale } from "@/i18n/client";
import { dateTag, timeTag } from "@/i18n/format";
import {
  START_GROUPS,
  isoDay,
  onHoliday,
  timeProblem,
  type Holiday,
  type WorkingHours,
} from "@/lib/service-hours";

/** One-letter weekday names, Sunday first (4 January 2026 was a Sunday). */
function weekdayLetters(tag: string): string[] {
  return Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 4 + i).toLocaleDateString(tag, { weekday: "narrow" }));
}

function buildMonth(monthOffset: number, tag: string) {
  const base = new Date();
  const first = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const days: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) days.push(new Date(first.getFullYear(), first.getMonth(), d));
  return { label: first.toLocaleDateString(tag, { month: "long", year: "numeric" }), days };
}

/** "14:00" written the local way. */
function slotLabel(slot: string, clock: string): string {
  const [h, m] = slot.split(":").map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(clock, { hour: "numeric", minute: "2-digit" });
}

const ALL_SLOTS = [...START_GROUPS.morning, ...START_GROUPS.afternoon, ...START_GROUPS.evening];

/**
 * Date and start time for a job, within Sewa's service hours and the
 * seller's own days, hours and holidays. Days and times that cannot be
 * booked are greyed out; the server checks the same again.
 */
export function useServiceTime(opts: {
  hours: number;
  workingHours: WorkingHours | null;
  holidays: Holiday[];
  /** How far ahead a start time must be, in minutes. */
  leadMinutes: number;
  maxDaysAhead?: number;
}) {
  const [date, setDate] = useState<Date | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  // The moment the screen opened; later lead-time slips are caught by the server.
  const [now] = useState(() => Date.now());
  const { hours, workingHours, holidays, leadMinutes, maxDaysAhead = 90 } = opts;

  const blockedSlot = useMemo(() => {
    return (day: Date, slot: string) => {
      const [h, m] = slot.split(":").map(Number);
      const at = new Date(day);
      at.setHours(h, m, 0, 0);
      if (at.getTime() < now + leadMinutes * 60_000) return true;
      if (at.getTime() > now + maxDaysAhead * 24 * 3600_000) return true;
      return timeProblem({ day, start: slot, hours, workingHours, holidays }) !== null;
    };
  }, [now, hours, workingHours, holidays, leadMinutes, maxDaysAhead]);

  const blockedDay = useMemo(
    () => (day: Date) => {
      if (workingHours && !workingHours[String(day.getDay())]) return true;
      if (onHoliday(holidays, isoDay(day))) return true;
      return ALL_SLOTS.every((s) => blockedSlot(day, s));
    },
    [workingHours, holidays, blockedSlot],
  );

  // A time chosen earlier no longer counts once the day or job length rules it out.
  const time = date && picked && !blockedSlot(date, picked) ? picked : null;

  return {
    date,
    time,
    isoDate: date ? isoDay(date) : "",
    pickDate: (d: Date) => setDate(d),
    pickTime: setPicked,
    blockedDay,
    blockedSlot,
  };
}

export function ServiceTimePicker({
  date,
  time,
  pickDate,
  pickTime,
  blockedDay,
  blockedSlot,
}: ReturnType<typeof useServiceTime>) {
  const t = useT();
  const w = t.booking.form;
  const locale = useLocale();
  const tag = dateTag(locale);
  const clock = timeTag(locale);
  const [monthOffset, setMonthOffset] = useState(0);
  const { label, days } = useMemo(() => buildMonth(monthOffset, tag), [monthOffset, tag]);
  const dow = useMemo(() => weekdayLetters(tag), [tag]);
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const groups = [
    { label: w.morning, slots: START_GROUPS.morning },
    { label: w.afternoon, slots: START_GROUPS.afternoon },
    { label: w.evening, slots: START_GROUPS.evening },
  ];

  return (
    <>
      <CalendarCard
        label={label}
        weekdays={dow}
        days={days}
        today={today}
        selected={date}
        onPick={pickDate}
        isDisabled={blockedDay}
        onPrev={() => setMonthOffset((m) => Math.max(0, m - 1))}
        onNext={() => setMonthOffset((m) => Math.min(3, m + 1))}
        prevLabel={t.booking.ui.prevMonth}
        nextLabel={t.booking.ui.nextMonth}
      />
      {date
        ? groups.map((g) => (
            <SlotChips
              key={g.label}
              label={g.label}
              slots={[...g.slots]}
              value={time}
              onPick={pickTime}
              isDisabled={(slot) => blockedSlot(date, slot)}
              format={(slot) => slotLabel(slot, clock)}
            />
          ))
        : null}
      <Notice icon="schedule">{w.serviceHoursNote}</Notice>
    </>
  );
}
