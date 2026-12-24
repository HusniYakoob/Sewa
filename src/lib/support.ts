/** Help chats with Sewa: the problems a person can pick, and support hours. Safe in the browser. */

export const SUPPORT_TOPICS = [
  "late",
  "no_show",
  "not_home",
  "not_finished",
  "price_changed",
  "damage",
  "unsafe",
  "refund",
  "payment",
  "account",
  "other",
] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];
export type SupportStatus = "open" | "waiting" | "solved";
export type SupportQueue = "safety" | "money" | "general";

export const STATUS_BADGE: Record<SupportStatus, "info" | "warning" | "success"> = {
  open: "info",
  waiting: "warning",
  solved: "success",
};

export function isSupportTopic(v: string): v is SupportTopic {
  return (SUPPORT_TOPICS as readonly string[]).includes(v);
}

export const TOPIC_ICON: Record<SupportTopic, string> = {
  late: "schedule",
  no_show: "person_off",
  not_home: "door_front",
  not_finished: "pending_actions",
  price_changed: "price_change",
  damage: "broken_image",
  unsafe: "sos",
  refund: "currency_exchange",
  payment: "credit_card",
  account: "manage_accounts",
  other: "help",
};

/** The problems offered, by who is asking and whether a booking is picked. */
export function topicsFor(who: "buyer" | "seller" | "none"): SupportTopic[] {
  if (who === "buyer") return ["late", "no_show", "not_finished", "price_changed", "damage", "unsafe", "refund", "payment", "other"];
  if (who === "seller") return ["not_home", "price_changed", "damage", "unsafe", "payment", "other"];
  return ["account", "payment", "refund", "unsafe", "other"];
}

/** Same rule as support_queue() in the database. */
export function queueOf(topic: SupportTopic): SupportQueue {
  if (topic === "unsafe") return "safety";
  if (topic === "refund" || topic === "payment" || topic === "price_changed" || topic === "damage") return "money";
  return "general";
}

/** Bookings on which SOS is offered: confirmed and not yet finished. */
export const SOS_STATUSES = ["accepted", "arrived", "in_progress"];

/**
 * Hours the team answers help chats, Sri Lanka time (24 hour clock).
 * The owner sets these; SOS alerts go out at any hour regardless.
 */
export const SUPPORT_HOURS = { open: 8, close: 20 };

function colomboHour(now: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Colombo" }).format(now));
}

export function supportOpenNow(now = new Date()): boolean {
  const h = colomboHour(now);
  return h >= SUPPORT_HOURS.open && h < SUPPORT_HOURS.close;
}

/** A clock time at the given hour today, for showing support hours in the reader's language. */
export function hourDate(hour: number): Date {
  const d = new Date();
  // Asia/Colombo is UTC+5:30 all year.
  d.setUTCHours(hour - 5, -30, 0, 0);
  return d;
}

export function supportRef(id: string): string {
  return `HC-${id.slice(0, 6).toUpperCase()}`;
}
