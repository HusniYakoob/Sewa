import "server-only";
import crypto from "crypto";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DICTIONARIES, isLocale, type Locale } from "@/i18n/dictionaries";
import type { NoticeKind } from "@/i18n/messages/notify";
import { dateTag, fill, formatDateTime, formatTime, hoursLabel } from "@/i18n/format";
import { formatLKR } from "@/lib/pricing";
import { sendEmail, emailLayout } from "./email";
import { logError } from "./error-log";
import { sendSms } from "./sms";
import { pushReady, sendPush, type PushPlatform } from "./push";

type Admin = ReturnType<typeof createAdminClient>;
type NoticeData = Record<string, unknown>;

/** Kinds read by the buyer: {name} is the seller. Every other kind names the buyer. */
const TO_BUYER = new Set<NoticeKind>([
  "booking_accepted",
  "booking_declined",
  "booking_expired",
  "cancelled_by_seller",
  "seller_arrived",
  "seller_on_way",
  "job_completed",
  "job_review_nudge",
  "job_review_last",
  "refund_sent",
  "dispute_refunded",
  "dispute_closed",
  "booking_running_late",
  "booking_provider_late",
  "booking_no_show",
  "booking_customer_absent",
  "job_confirm_done",
  "charge_time_requested",
  "charge_extra_requested",
  "refund_credit",
  "credit_short",
  "remind_me",
]);

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");

/**
 * Tell someone something happened: a line in their notification list, plus
 * an email and, for urgent booking events, a text message, depending on
 * their settings and the console's text-message switch. Never throws: a
 * notification failing must not undo the booking action that caused it.
 * Sending happens after the response, so the person's tap is not slowed down.
 */
export async function notify(
  userId: string | null | undefined,
  kind: NoticeKind,
  opts: { bookingId?: string; data?: NoticeData; link?: string; inApp?: boolean; sendAfter?: Date } = {},
): Promise<void> {
  if (!userId) return;
  try {
    const admin = createAdminClient();
    let data: NoticeData = opts.data ?? {};
    if (opts.bookingId) {
      const { data: base } = await admin.rpc("booking_notice_data", { p_booking: opts.bookingId });
      data = { ...((base as NoticeData | null) ?? {}), ...data };
    }
    await admin.rpc("queue_notification", {
      p_user: userId,
      p_kind: kind,
      p_data: data,
      p_link: opts.link ?? (opts.bookingId ? `/booking/${opts.bookingId}` : null),
      p_in_app: opts.inApp ?? true,
      p_send_after: (opts.sendAfter ?? new Date()).toISOString(),
    });
    sendSoon();
  } catch {
    // Logged nowhere on purpose: the queue row (or its absence) is the record.
  }
}

/** Send whatever is due, after the current response has gone out. */
export function sendSoon() {
  try {
    after(() => processOutbox());
  } catch {
    void processOutbox();
  }
}

/** The words for one notification, in one language. */
export function renderNotice(locale: Locale, kind: string, data: NoticeData) {
  const dict = DICTIONARIES[locale];
  const t = dict.notify;
  const words = (t.kinds as Record<string, { title: string; body: string; sms?: string }>)[kind];
  if (!words) return null;
  // Booking notices carry the job's time; a new sign-in carries its own time.
  const at = typeof data.scheduled_at === "string" ? data.scheduled_at : typeof data.at === "string" ? data.at : null;
  const when = at ? new Date(at) : null;
  const place = noticePlace(locale, data);
  const vars: Record<string, string> = {
    service: String(data.service ?? ""),
    date: when
      ? formatDateTime(when, locale)
      : "",
    name: String(
      data.name ?? (TO_BUYER.has(kind as NoticeKind) ? data.seller_name : data.buyer_name) ?? "",
    ),
    amount: formatLKR(Number(data.amount ?? data.total ?? 0)),
    reference: String(data.reference ?? ""),
    eta: typeof data.eta === "string" ? formatTime(data.eta, locale) : "",
    proposed: typeof data.proposed_at === "string" ? formatDateTime(data.proposed_at, locale) : "",
    fee: formatLKR(Number(data.fee ?? 0)),
    count: String(data.count ?? ""),
    plan: String(data.plan ?? ""),
    reason: String(data.reason ?? ""),
    company: String(data.company ?? ""),
    device: noticeDevice(t.ui, data),
    place: place ? fill(t.ui.place, { place }) : "",
    hours: data.hours != null && Number(data.hours) > 0 ? hoursLabel(Number(data.hours), dict.common) : "",
    title: String(data.title ?? ""),
    refund: formatLKR(Number(data.refund ?? 0)),
    task: String(data.task ?? ""),
    area: String(data.area ?? ""),
    question: String(data.question ?? ""),
    bank: String(data.bank ?? ""),
    last4: String(data.last4 ?? ""),
    until: typeof data.until === "string" ? formatDateTime(data.until, locale) : "",
  };
  // A finished hourly job tells the buyer about the refund for time not used.
  const extra = kind === "job_completed" && Number(data.refund ?? 0) > 0 ? ` ${fill(t.ui.unusedRefund, vars)}` : "";
  return {
    title: fill(words.title, vars),
    body: (fill(words.body, vars) + extra).replace(/\s+/g, " ").trim(),
    sms: words.sms ? fill(words.sms, vars) : null,
    button: t.buttons[kind] ?? t.ui.open,
    ui: t.ui,
  };
}

/** "Chrome on Android" in the reader's language (a new sign-in notice). */
function noticeDevice(ui: { device: string; unknownDevice: string }, data: NoticeData): string {
  const browser = typeof data.browser === "string" && data.browser ? data.browser : null;
  const os = typeof data.os === "string" && data.os ? data.os : null;
  if (browser && os) return fill(ui.device, { browser, os });
  return os ?? browser ?? ui.unknownDevice;
}

/** "Colombo, Sri Lanka" with the country named in the reader's language, or "" when unknown. */
function noticePlace(locale: Locale, data: NoticeData): string {
  const city = typeof data.city === "string" ? data.city.trim() : "";
  const code = typeof data.country === "string" && /^[A-Z]{2}$/.test(data.country) ? data.country : "";
  let country = code;
  if (code) {
    try {
      country = new Intl.DisplayNames([dateTag(locale), "en"], { type: "region" }).of(code) ?? code;
    } catch {
      country = code;
    }
  }
  return [city, country].filter(Boolean).join(", ");
}

type OutboxRow = {
  id: string;
  user_id: string;
  channel: "email" | "sms" | "push";
  kind: string;
  data: NoticeData;
  link: string | null;
  attempts: number;
};

/** Send queued emails and texts that are due, in small claimed batches. */
export async function processOutbox(): Promise<number> {
  let sent = 0;
  try {
    const admin = createAdminClient();
    for (let round = 0; round < 4; round++) {
      const { data: rows } = await admin.rpc("claim_outbox", { p_limit: 25 });
      const batch = (rows ?? []) as OutboxRow[];
      if (!batch.length) break;
      for (const row of batch) {
        if (await deliver(admin, row)) sent++;
      }
    }
  } catch {
    // Unsent rows stay in the queue for the next run.
  }
  return sent;
}

async function finish(
  admin: Admin,
  id: string,
  result: { sent?: boolean; skipped?: string; error?: string },
  channel: OutboxRow["channel"] = "email",
) {
  if (!result.sent && !result.skipped) {
    if (channel === "push") await logError("job", result.error ?? "Push notification failed to send", { path: "outbox/push" });
    else await logError("email", result.error ?? "Email or text failed to send", { path: "outbox" });
  }
  await admin
    .from("notification_outbox")
    .update(
      result.sent
        ? { sent_at: new Date().toISOString(), last_error: null }
        : result.skipped
          ? { skipped: result.skipped }
          : { last_error: result.error ?? "failed", claimed_at: null },
    )
    .eq("id", id);
}

/** The picture at the top of an email, for the kinds that have one. */
const EMAIL_BANNER: Record<string, "booking" | "done" | "payout" | "verification" | "task" | "taskWon" | undefined> = {
  booking_request: "booking",
  booking_accepted: "booking",
  booking_time_accepted: "booking",
  job_completed: "done",
  job_completed_seller: "done",
  payout_paid: "payout",
  payout_failed: "payout",
  nic_approved: "verification",
  ad_approved: "verification",
  ad_approved_nic: "verification",
  ad_approved_setup: "verification",
  company_approved: "verification",
  task_approved: "task",
  task_offer: "task",
  task_question: "task",
  task_answer: "task",
  task_match: "task",
  task_won: "taskWon",
};

async function deliver(admin: Admin, row: OutboxRow): Promise<boolean> {
  const { data: person } = await admin
    .from("profiles")
    .select("full_name, email, phone, phone_verified, locale")
    .eq("id", row.user_id)
    .maybeSingle();
  if (!person) {
    await finish(admin, row.id, { skipped: "no profile" });
    return false;
  }

  // A chat email is only for messages still unread when it is due.
  if (row.kind === "new_message") {
    const convId = String(row.data.conversation_id ?? "");
    const side = row.data.side === "seller" ? "seller_last_read_at" : "buyer_last_read_at";
    const { data: conv } = await admin.from("conversations").select(side).eq("id", convId).maybeSingle();
    const readAt = (conv as Record<string, string | null> | null)?.[side];
    if (readAt && new Date(readAt) >= new Date(String(row.data.sent_at ?? 0))) {
      await finish(admin, row.id, { skipped: "read in app" });
      return false;
    }
  }

  const locale: Locale = isLocale(person.locale) ? person.locale : "en";
  const words = renderNotice(locale, row.kind, row.data);
  if (!words) {
    await finish(admin, row.id, { skipped: "unknown kind" });
    return false;
  }
  const url = `${SITE()}${row.link ?? "/home"}`;

  if (row.channel === "push") {
    const res = await deliverPush(admin, row, words);
    await finish(admin, row.id, res, "push");
    return Boolean(res.sent);
  }

  if (row.channel === "email") {
    if (!person.email) return finish(admin, row.id, { skipped: "no email" }).then(() => false);
    if (!process.env.RESEND_API_KEY) return finish(admin, row.id, { skipped: "email not set up" }).then(() => false);
    const { html, text } = emailLayout({
      lang: locale,
      hello: fill(words.ui.hello, { name: person.full_name || "" }).replace(" ,", ","),
      title: words.title,
      body: words.body,
      buttonLabel: words.button,
      buttonUrl: url,
      footer: "",
      reason: words.ui.footer,
      banner: EMAIL_BANNER[row.kind],
    });
    const res = await sendEmail({ to: person.email, subject: words.title, html, text });
    await finish(admin, row.id, res.ok ? { sent: true } : { error: res.error });
    return res.ok;
  }

  if (!person.phone || !person.phone_verified || !words.sms) {
    await finish(admin, row.id, { skipped: "no verified phone" });
    return false;
  }
  const res = await sendSms(person.phone, words.sms);
  await finish(admin, row.id, res.ok ? { sent: true } : { error: res.error });
  return res.ok;
}

/**
 * A push to every phone the person has the app on. Sent if at least one
 * phone took it; tokens a phone no longer accepts are removed.
 */
async function deliverPush(
  admin: Admin,
  row: OutboxRow,
  words: { title: string; body: string },
): Promise<{ sent?: boolean; skipped?: string; error?: string }> {
  const { data: devices } = await admin
    .from("push_devices")
    .select("token, platform")
    .eq("user_id", row.user_id)
    .order("last_seen_at", { ascending: false })
    .limit(10);
  const list = (devices ?? []) as { token: string; platform: PushPlatform }[];
  if (!list.length) return { skipped: "no phone" };
  const ready = list.filter((d) => pushReady(d.platform));
  if (!ready.length) return { skipped: "push not set up" };
  // One chat or booking shows as one notification on the phone, replaced
  // by the next one about it rather than stacking up.
  const tag =
    typeof row.data.conversation_id === "string"
      ? `chat-${row.data.conversation_id}`
      : typeof row.data.booking_id === "string"
        ? `booking-${row.data.booking_id}`
        : undefined;
  const message = { title: words.title, body: words.body, link: row.link ?? "/notifications", tag };
  const results = await Promise.all(ready.map((d) => sendPush(d.platform, d.token, message)));
  const gone = ready.filter((_, i) => {
    const r = results[i];
    return !r.ok && r.gone;
  });
  if (gone.length) await admin.from("push_devices").delete().in("token", gone.map((d) => d.token));
  if (results.some((r) => r.ok)) return { sent: true };
  if (gone.length === ready.length) return { skipped: "phone no longer accepts alerts" };
  const firstError = results.find((r): r is Extract<typeof r, { ok: false }> => !r.ok);
  return { error: firstError?.error ?? "push failed" };
}

/** Constant-time check of the secret the Supabase webhook sends. */
export function outboxSecretOk(given: string | null): boolean {
  const secret = process.env.OUTBOX_SECRET ?? "";
  if (secret.length < 32 || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** The account id behind a seller profile, for notifying sellers. */
export async function sellerUserId(sellerProfileId: string | null | undefined): Promise<string | null> {
  if (!sellerProfileId) return null;
  const { data } = await createAdminClient()
    .from("seller_profiles")
    .select("user_id")
    .eq("id", sellerProfileId)
    .maybeSingle();
  return (data as { user_id: string } | null)?.user_id ?? null;
}

/**
 * Chat: one email if the message is still unread 10 minutes later. Only one
 * waits per chat at a time, so a long conversation sends one email, not many.
 */
export async function notifyNewMessage(opts: {
  recipientId: string | null;
  conversationId: string;
  recipientSide: "buyer" | "seller";
  senderName: string;
}): Promise<void> {
  if (!opts.recipientId) return;
  try {
    const admin = createAdminClient();
    const { data: waiting } = await admin
      .from("notification_outbox")
      .select("id")
      .eq("user_id", opts.recipientId)
      .eq("kind", "new_message")
      .is("sent_at", null)
      .is("skipped", null)
      .contains("data", { conversation_id: opts.conversationId })
      .limit(1);
    if (waiting?.length) return;
    await notify(opts.recipientId, "new_message", {
      inApp: false,
      link: `/chats/${opts.conversationId}`,
      sendAfter: new Date(Date.now() + 10 * 60_000),
      data: {
        conversation_id: opts.conversationId,
        side: opts.recipientSide,
        sent_at: new Date().toISOString(),
        name: opts.senderName,
      },
    });
  } catch {
    // Chat works without the email.
  }
}
