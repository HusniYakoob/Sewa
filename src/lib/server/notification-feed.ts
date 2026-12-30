import "server-only";
import { createClient } from "@/lib/supabase/server";
import { renderNotice } from "@/lib/server/notify";
import { getLocale } from "@/i18n/server";
import { formatDateTime, formatTime, slAddDays, slDayKey, slDayStart } from "@/i18n/format";

export type FeedType = "all" | "unread" | "bookings" | "payments" | "tasks" | "account";
export type FeedRange = "any" | "today" | "7d" | "30d";
export type FeedGroup = "today" | "yesterday" | "week" | "earlier";

export type FeedItem = {
  id: string;
  icon: string;
  title: string;
  body: string;
  unread: boolean;
  when: string;
  group: FeedGroup;
};

export const FEED_TYPES: FeedType[] = ["all", "unread", "bookings", "payments", "tasks", "account"];
export const FEED_RANGES: FeedRange[] = ["any", "today", "7d", "30d"];

const ICON: Record<string, string> = {
  booking_request: "event_available",
  new_sign_in: "shield",
  request_expiring: "timer",
  request_missed: "event_busy",
  booking_accepted: "check_circle",
  booking_declined: "event_busy",
  booking_expired: "event_busy",
  cancelled_by_buyer: "event_busy",
  cancelled_by_seller: "event_busy",
  job_reminder: "schedule",
  seller_arrived: "location_on",
  seller_on_way: "directions_car",
  job_completed: "task_alt",
  job_completed_seller: "task_alt",
  refund_sent: "currency_exchange",
  payout_paid: "account_balance",
  payout_failed: "error",
  bank_changed: "account_balance",
  admin_money_check: "verified_user",
  system_alert: "error",
  dispute_opened: "report",
  dispute_refunded: "currency_exchange",
  dispute_refunded_seller: "report",
  dispute_closed: "gavel",
  dispute_closed_seller: "gavel",
  nic_approved: "verified_user",
  nic_rejected: "gpp_bad",
  strike_added: "warning",
  seller_paused: "pause_circle",
  company_approved: "apartment",
  company_rejected: "apartment",
  ad_hidden: "visibility_off",
  ad_restored: "visibility",
  task_approved: "check_circle",
  task_changes: "edit",
  task_removed: "report",
  task_expired: "event_busy",
  task_offer: "payments",
  task_question: "help",
  task_answer: "chat",
  task_match: "work",
  task_won: "task_alt",
  task_taken: "work",
  task_closed: "event_busy",
  task_offer_removed: "report",
  refund_credit: "wallet",
  credit_added: "wallet",
  credit_short: "currency_exchange",
  referral_rewarded: "redeem",
  referral_welcome: "redeem",
  remind_me: "repeat",
  ad_approved_setup: "task_alt",
  chargeback_hold: "pause_circle",
  chargeback_released: "check_circle",
  privacy_done: "lock",
  job_review_nudge: "star",
  job_review_last: "star",
  job_rate_customer: "star",
  privacy_refused: "lock",
  chargeback_taken: "currency_exchange",
};

const PAYMENT_KINDS = ["refund_sent", "payout_paid", "payout_failed", "bank_changed", "dispute_refunded", "dispute_refunded_seller",
  "refund_credit", "credit_added", "credit_short", "referral_rewarded", "referral_welcome",
  "chargeback_hold", "chargeback_released", "chargeback_taken"];
const ACCOUNT_KINDS = [
  "new_sign_in",
  "nic_approved",
  "nic_rejected",
  "strike_added",
  "seller_paused",
  "company_approved",
  "company_rejected",
  "ad_hidden",
  "ad_restored",
  "privacy_done",
  "privacy_refused",
];

/** Which filter a kind of notice belongs to. */
function typeOf(kind: string): Exclude<FeedType, "all" | "unread"> {
  if (kind.startsWith("task_")) return "tasks";
  if (PAYMENT_KINDS.includes(kind)) return "payments";
  if (ACCOUNT_KINDS.includes(kind)) return "account";
  return "bookings";
}

/** The signed-in person's notices, filtered, newest first, grouped by day as Sri Lanka counts it. */
export async function loadFeed(type: FeedType, range: FeedRange): Promise<FeedItem[]> {
  const supabase = await createClient();
  const locale = await getLocale();
  const today = slDayKey();
  let query = supabase
    .from("notifications")
    .select("id, kind, data, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(type === "all" ? 80 : 200);
  if (type === "unread") query = query.is("read_at", null);
  if (range === "today") query = query.gte("created_at", slDayStart(today).toISOString());
  if (range === "7d") query = query.gte("created_at", slDayStart(slAddDays(today, -6)).toISOString());
  if (range === "30d") query = query.gte("created_at", slDayStart(slAddDays(today, -29)).toISOString());
  const { data } = await query;
  const rows = (data ?? []) as { id: string; kind: string; data: Record<string, unknown>; read_at: string | null; created_at: string }[];

  const yesterday = slAddDays(today, -1);
  const weekStart = slAddDays(today, -6);
  const items: FeedItem[] = [];
  for (const r of rows) {
    if (type !== "all" && type !== "unread" && typeOf(r.kind) !== type) continue;
    const words = renderNotice(locale, r.kind, r.data);
    if (!words) continue;
    const day = slDayKey(r.created_at);
    const group: FeedGroup = day === today ? "today" : day === yesterday ? "yesterday" : day >= weekStart ? "week" : "earlier";
    items.push({
      id: r.id,
      icon: ICON[r.kind] ?? "notifications",
      title: words.title,
      body: words.body,
      unread: !r.read_at,
      when:
        group === "today" || group === "yesterday"
          ? formatTime(r.created_at, locale)
          : formatDateTime(r.created_at, locale, { day: "numeric", month: "short" }),
      group,
    });
    if (items.length >= 60) break;
  }
  return items;
}

export function parseType(v: unknown): FeedType {
  return FEED_TYPES.includes(v as FeedType) ? (v as FeedType) : "all";
}
export function parseRange(v: unknown): FeedRange {
  return FEED_RANGES.includes(v as FeedRange) ? (v as FeedRange) : "any";
}
