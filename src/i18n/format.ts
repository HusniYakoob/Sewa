import type { Locale } from "./dictionaries";

/** Fill placeholders: fill("Hello {name}", { name: "Amal" }) gives "Hello Amal". */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** "1 hour", "2.5 hours" in the reader's language (common.hourOne and hoursMany). */
export function hoursLabel(hours: number, words: { hourOne: string; hoursMany: string }): string {
  const n = Number(hours);
  return n === 1 ? words.hourOne : fill(words.hoursMany, { n: Number.isInteger(n) ? n : n.toFixed(1) });
}

/**
 * Every time Sewa shows is Sri Lanka time. Servers run on UTC, so a page that
 * leaves the zone out would show a 5:30 PM job as 12:00 PM.
 */
export const SL_TIME_ZONE = "Asia/Colombo";

/**
 * The locale tag for dates: Sinhala and Tamil month and day names, and in
 * English the house order "Fri, 11 Dec 2026" (day before month).
 */
export function dateTag(locale: Locale): string {
  return locale === "si" ? "si-LK" : locale === "ta" ? "ta-LK" : "en-GB";
}

/** The locale tag for clock times: "5:30 PM" in English, not "17:30". */
export function timeTag(locale: Locale): string {
  return locale === "si" ? "si-LK" : locale === "ta" ? "ta-LK" : "en-LK";
}

/** A date in Sri Lanka time, such as "Fri, 11 Dec 2026". */
export function formatDate(
  at: Date | string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  return new Date(at).toLocaleDateString(dateTag(locale), { ...options, timeZone: SL_TIME_ZONE });
}

/** A clock time in Sri Lanka time, such as "5:30 PM". */
export function formatTime(at: Date | string, locale: Locale): string {
  return new Date(at).toLocaleTimeString(timeTag(locale), {
    hour: "numeric",
    minute: "2-digit",
    timeZone: SL_TIME_ZONE,
  });
}

/** A date and time together, such as "Fri, 11 Dec · 5:30 PM". */
export function formatDateTime(
  at: Date | string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" },
): string {
  return `${formatDate(at, locale, options)} · ${formatTime(at, locale)}`;
}

/** The Sri Lanka calendar day of an instant, as "2026-12-11". */
export function slDayKey(at: Date | string = new Date()): string {
  return new Date(at).toLocaleDateString("en-CA", { timeZone: SL_TIME_ZONE });
}

/** The day `days` after (or before, when negative) a day key. */
export function slAddDays(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The first day of the month `months` after (or before) a day key's month. */
export function slAddMonths(key: string, months: number): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 10);
}

/** The instant a Sri Lanka day begins. Sri Lanka keeps +05:30 all year. */
export function slDayStart(key: string): Date {
  return new Date(`${key}T00:00:00+05:30`);
}
