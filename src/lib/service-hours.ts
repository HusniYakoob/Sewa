/**
 * Sewa's service day and sellers' working hours, shared by the booking
 * screens and the server. The database checks the same rules
 * (booking_time_problem in supabase/migrations/0025_service_hours.sql), so a
 * change here must be made there too.
 *
 * Sri Lanka time: a job starts from 7:00 AM and no later than 8:00 PM, and
 * all booked work, extra time included, ends by 10:00 PM.
 */
export const SERVICE_OPEN = "07:00";
export const SERVICE_LAST_START = "20:00";
export const SERVICE_CLOSE = "22:00";

export type DayHours = { open: string; close: string } | null;
/** "0" Sunday to "6" Saturday. */
export type WorkingHours = Record<string, DayHours>;
export type Holiday = { id?: string; starts_on: string; ends_on: string; note?: string | null };

export const WEEKDAYS = ["1", "2", "3", "4", "5", "6", "0"] as const; // Monday first, as Sri Lanka's week reads

export const FULL_WEEK: WorkingHours = Object.fromEntries(
  ["0", "1", "2", "3", "4", "5", "6"].map((d) => [d, { open: SERVICE_OPEN, close: SERVICE_CLOSE }]),
);

/** Start times offered to buyers, on the hour, grouped as the screens show them. */
export const START_GROUPS = {
  morning: ["07:00", "08:00", "09:00", "10:00", "11:00"],
  afternoon: ["12:00", "13:00", "14:00", "15:00", "16:00"],
  evening: ["17:00", "18:00", "19:00", "20:00"],
} as const;

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** Half-hour times from `from` to `to`, both included. */
export function halfHours(from = SERVICE_OPEN, to = SERVICE_CLOSE): string[] {
  const out: string[] = [];
  for (let m = toMinutes(from); m <= toMinutes(to); m += 30) out.push(fromMinutes(m));
  return out;
}

const TIME = /^([01]\d|2[0-3]):[03]0$/;

/** A day's hours as stored, or null when it is not valid. */
function readDay(v: unknown): DayHours | undefined {
  if (v === null) return null;
  if (!v || typeof v !== "object") return undefined;
  const { open, close } = v as { open?: unknown; close?: unknown };
  if (typeof open !== "string" || typeof close !== "string" || !TIME.test(open) || !TIME.test(close)) return undefined;
  if (toMinutes(open) < toMinutes(SERVICE_OPEN) || toMinutes(close) > toMinutes(SERVICE_CLOSE)) return undefined;
  if (toMinutes(close) - toMinutes(open) < 60) return undefined;
  return { open, close };
}

/** Working hours from the database or a form; anything unreadable is the full service day. */
export function readWorkingHours(raw: unknown): WorkingHours {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: WorkingHours = {};
  for (const d of ["0", "1", "2", "3", "4", "5", "6"]) {
    const v = readDay(src[d]);
    out[d] = v === undefined ? (d in src ? null : FULL_WEEK[d]) : v;
  }
  return out;
}

/** True when every day is valid as sent (used to refuse a bad form). */
export function validWorkingHours(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const src = raw as Record<string, unknown>;
  return ["0", "1", "2", "3", "4", "5", "6"].every((d) => readDay(src[d]) !== undefined);
}

/** "2026-12-20" for a date, read on the device's own calendar. */
export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function onHoliday(holidays: Holiday[], day: string): boolean {
  return holidays.some((h) => day >= h.starts_on && day <= h.ends_on);
}

export type TimeProblem = "outside_service_hours" | "seller_day_off" | "seller_hours" | "seller_away";

/**
 * Why a job at `start` on `day` lasting `hours` cannot be booked, or null.
 * The same rule as booking_time_problem in the database.
 */
export function timeProblem(opts: {
  day: Date;
  start: string;
  hours: number;
  workingHours?: WorkingHours | null;
  holidays?: Holiday[];
}): TimeProblem | null {
  const start = toMinutes(opts.start);
  const end = start + Math.max(opts.hours, 0.5) * 60;
  if (start < toMinutes(SERVICE_OPEN) || start > toMinutes(SERVICE_LAST_START) || end > toMinutes(SERVICE_CLOSE)) {
    return "outside_service_hours";
  }
  if (!opts.workingHours) return null;
  const today = opts.workingHours[String(opts.day.getDay())];
  if (!today) return "seller_day_off";
  if (start < toMinutes(today.open) || end > toMinutes(today.close)) return "seller_hours";
  if (opts.holidays && onHoliday(opts.holidays, isoDay(opts.day))) return "seller_away";
  return null;
}

/** The database's reason, from an error such as "booking_time:seller_away". */
export function timeProblemFromError(message: string | undefined | null): TimeProblem | "past_closing" | null {
  const m = /booking_time:([a-z_]+)/.exec(message ?? "");
  return m ? (m[1] as TimeProblem | "past_closing") : null;
}

/** The words for a reason a time cannot be booked (booking.create in the messages). */
export function timeProblemText(
  problem: TimeProblem | "past_closing",
  w: { timeOutside: string; sellerDayOff: string; sellerHours: string; sellerAway: string },
): string {
  switch (problem) {
    case "seller_day_off":
      return w.sellerDayOff;
    case "seller_hours":
      return w.sellerHours;
    case "seller_away":
      return w.sellerAway;
    default:
      return w.timeOutside;
  }
}
