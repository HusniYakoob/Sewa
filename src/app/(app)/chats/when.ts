import type { Locale } from "@/i18n/dictionaries";
import { dateTag } from "@/i18n/format";

/**
 * Chat times, always in Sri Lanka time so the server render and the phone
 * agree on "Today" and "Yesterday".
 */
const TZ = "Asia/Colombo";

/** The calendar day of a moment in Sri Lanka, as "2026-12-07". */
export function chatDay(at: string | Date): string {
  return new Date(at).toLocaleDateString("en-CA", { timeZone: TZ });
}

function todayAndYesterday(): { today: string; yesterday: string } {
  const now = Date.now();
  return { today: chatDay(new Date(now)), yesterday: chatDay(new Date(now - 86_400_000)) };
}

/** "9:02 am" in the reader's language. */
export function chatTime(at: string, locale: Locale): string {
  return new Date(at).toLocaleTimeString(dateTag(locale), { hour: "numeric", minute: "2-digit", timeZone: TZ });
}

/** Day separator in a thread: "Today", "Yesterday" or "2 Jul" (with the year when it is not this year). */
export function chatDayLabel(at: string, locale: Locale, words: { today: string; yesterday: string }): string {
  const day = chatDay(at);
  const { today, yesterday } = todayAndYesterday();
  if (day === today) return words.today;
  if (day === yesterday) return words.yesterday;
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return new Date(at).toLocaleDateString(dateTag(locale), {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    timeZone: TZ,
  });
}

/** Chats list: the time today, "Yesterday", or the date. */
export function chatListWhen(at: string, locale: Locale, yesterdayWord: string): string {
  const day = chatDay(at);
  const { today, yesterday } = todayAndYesterday();
  if (day === today) return chatTime(at, locale);
  if (day === yesterday) return yesterdayWord;
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return new Date(at).toLocaleDateString(dateTag(locale), {
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "2-digit",
    timeZone: TZ,
  });
}
