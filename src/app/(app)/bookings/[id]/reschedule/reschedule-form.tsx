"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { requestReschedule, type RescheduleState } from "./actions";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT, useLocale } from "@/i18n/client";
import { dateTag } from "@/i18n/format";

const AM_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM"];
const PM_SLOTS = ["12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
/** One-letter weekday names, Sunday first (4 January 2026 was a Sunday). */
function weekdayLetters(tag: string): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 4 + i).toLocaleDateString(tag, { weekday: "narrow" }),
  );
}

/** A slot such as "8:00 AM" written the local way. */
function slotLabel(slot: string, tag: string): string {
  const [h, m] = to24Hour(slot).split(":").map(Number);
  return new Date(2026, 0, 1, h, m).toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit" });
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
  const tag = dateTag(useLocale());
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

  return (
    <form action={action} className="flex min-h-dvh flex-col px-[22px] pb-24 pt-3">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="date" value={isoDate} />
      <input type="hidden" name="time" value={time ? to24Hour(time) : ""} />

      <div className="flex items-center gap-3">
        <Link
          href="/bookings"
          aria-label={t.common.back}
          className="flex h-[42px] w-[42px] flex-none items-center justify-center rounded-full border border-border bg-surface"
        >
          <Icon name="arrow_back" />
        </Link>
        <p className="text-[17px] font-extrabold">{w.title}</p>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">{title}</p>
      <p className="mt-1 text-xs">
        <span className="font-bold uppercase text-muted-foreground/50">{w.originalTime}</span>{" "}
        <span className="text-muted-foreground line-through">
          {new Date(originalTime).toLocaleString(tag, {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          })}
        </span>
      </p>

      <div className="mt-3.5 rounded-[22px] border-[1.5px] border-border bg-surface p-4.5 shadow-[0_6px_20px_-14px_rgba(131,77,251,.5)]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-surface-muted"
          >
            <Icon name="chevron_left" />
          </button>
          <span className="text-[15px] font-extrabold">{label}</span>
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-surface-muted"
          >
            <Icon name="chevron_right" />
          </button>
        </div>
        <div className="mt-3.5 grid grid-cols-7 gap-0.5">
          {dow.map((d, i) => (
            <div key={i} className="py-1 text-center text-[11px] font-extrabold text-muted-foreground/60">
              {d}
            </div>
          ))}
          {days.map((d, i) => {
            const disabled = !d || d < today;
            const selected = d && date && d.getTime() === date.getTime();
            return (
              <div key={i} className="flex items-center justify-center py-0.5">
                {d ? (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setDate(d)}
                    className={cn(
                      "flex h-[38px] w-[38px] items-center justify-center rounded-full text-[13.5px] font-bold",
                      selected
                        ? "bg-brand text-white"
                        : disabled
                          ? "text-muted-foreground/30"
                          : "text-foreground hover:bg-brand-tint",
                    )}
                  >
                    {d.getDate()}
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <h2 className="mt-5 text-[15px] font-extrabold">{f.morning}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {AM_SLOTS.map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setTime(slot)}
            className={cn(
              "rounded-xl border-[1.5px] px-4 py-2.5 text-[13.5px] font-extrabold transition active:scale-95",
              time === slot
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface text-foreground",
            )}
          >
            {slotLabel(slot, tag)}
          </button>
        ))}
      </div>
      <h2 className="mt-4 text-[15px] font-extrabold">{f.afternoon}</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {PM_SLOTS.map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => setTime(slot)}
            className={cn(
              "rounded-xl border-[1.5px] px-4 py-2.5 text-[13.5px] font-extrabold transition active:scale-95",
              time === slot
                ? "border-brand bg-brand text-white"
                : "border-border bg-surface text-foreground",
            )}
          >
            {slotLabel(slot, tag)}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <label htmlFor="note" className="text-[13px] font-bold">
          {w.noteLabel}
        </label>
        <textarea
          id="note"
          name="note"
          rows={2}
          placeholder={w.notePlaceholder}
          className="mt-1.5 w-full rounded-xl border-[1.5px] border-border bg-surface p-3.5 text-sm placeholder:text-muted-foreground focus-visible:border-brand focus-visible:outline-none"
        />
      </div>

      {state.error ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}

      <div className="flex-1" />
      <div className="py-6">
        <button
          type="submit"
          disabled={!date || !time || pending}
          className="flex w-full items-center justify-center rounded-2xl bg-brand py-4 text-[15.5px] font-extrabold text-white shadow-[0_12px_26px_rgba(131,77,251,.35)] transition active:scale-[.97] disabled:opacity-40"
        >
          {pending ? w.sending : w.send}
        </button>
      </div>
    </form>
  );
}
