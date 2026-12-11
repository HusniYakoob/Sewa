"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState, useMemo, useState } from "react";
import { requestReschedule, type RescheduleState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import {
  CalendarCard,
  DetailRow,
  ErrorLine,
  RowList,
  SlotChips,
  fieldClass,
} from "@/app/(app)/booking/[id]/booking-ui";
import { cn } from "@/lib/utils";
import { useT, useLocale } from "@/i18n/client";
import { dateTag, formatDateTime, timeTag } from "@/i18n/format";
import { FieldLabel } from "@/components/ui/input";

const AM_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM"];
const PM_SLOTS = ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
/** One-letter weekday names, Sunday first (4 January 2026 was a Sunday). */
function weekdayLetters(tag: string): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 4 + i).toLocaleDateString(tag, { weekday: "narrow" }),
  );
}

/** A slot such as "8:00 AM" written the local way. */
function slotLabel(slot: string, clock: string): string {
  const [h, m] = to24Hour(slot).split(":").map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(clock, { hour: "numeric", minute: "2-digit" });
}

function buildMonth(monthOffset: number, tag: string) {
  const base = new Date();
  const first = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const days: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(new Date(first.getFullYear(), first.getMonth(), d));
  }
  return { label: first.toLocaleDateString(tag, { month: "long", year: "numeric" }), days };
}

function to24Hour(slot: string): string {
  const [time, meridiem] = slot.split(" ");
  const [h, m] = time.split(":").map(Number);
  let hour = h % 12;
  if (meridiem === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function RescheduleForm({
  bookingId,
  title,
  originalTime,
}: {
  bookingId: string;
  title: string;
  originalTime: string;
}) {
  const t = useT();
  const w = t.booking.reschedule;
  const f = t.booking.form;
  const locale = useLocale();
  const tag = dateTag(locale);
  const clock = timeTag(locale);
  const [monthOffset, setMonthOffset] = useState(0);
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [state, action, pending] = useActionState<RescheduleState, FormData>(
    requestReschedule,
    {},
  );

  const { label, days } = useMemo(() => buildMonth(monthOffset, tag), [monthOffset, tag]);
  const dow = useMemo(() => weekdayLetters(tag), [tag]);
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const isoDate = date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    : "";

  const original = formatDateTime(originalTime, locale);

  return (
    <form action={action} className="pb-24">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="date" value={isoDate} />
      <input type="hidden" name="time" value={time ? to24Hour(time) : ""} />

      <AppHeader title={w.title} subtitle={title} backHref="/bookings" />

      <div className="mt-4 flex flex-col gap-4 px-5">
        <StateArtwork name="reschedule" size={64} />
        <RowList className="mt-0">
          <DetailRow
            icon="schedule"
            label={w.originalTime}
            sub={<span className="line-through">{original}</span>}
          />
        </RowList>

        <CalendarCard
          label={label}
          weekdays={dow}
          days={days}
          today={today}
          selected={date}
          onPick={setDate}
          onPrev={() => setMonthOffset((m) => m - 1)}
          onNext={() => setMonthOffset((m) => m + 1)}
          prevLabel={t.booking.ui.prevMonth}
          nextLabel={t.booking.ui.nextMonth}
        />

        <SlotChips
          label={f.morning}
          slots={AM_SLOTS}
          value={time}
          onPick={setTime}
          format={(slot) => slotLabel(slot, clock)}
        />
        <SlotChips
          label={f.afternoon}
          slots={PM_SLOTS}
          value={time}
          onPick={setTime}
          format={(slot) => slotLabel(slot, clock)}
        />

        <div className="flex flex-col gap-1">
          <FieldLabel htmlFor="note">
            {w.noteLabel}
          </FieldLabel>
          <textarea
            id="note"
            name="note"
            rows={2}
            placeholder={w.notePlaceholder}
            className={cn(fieldClass, "min-h-[85px]")}
          />
        </div>

        {state.error ? <ErrorLine text={state.error} /> : null}

        <Button type="submit" block disabled={!date || !time || pending} className="mt-1">
          {pending ? w.sending : w.send}
        </Button>
      </div>
    </form>
  );
}
