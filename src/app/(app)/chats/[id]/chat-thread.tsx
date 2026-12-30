"use client";

/* eslint-disable @next/next/no-img-element */
import { artImg } from "@/lib/art-image";
import { StateNote } from "@/components/ui/state-artwork";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BackLink } from "@/components/nav/nav-history";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { createClient } from "@/lib/supabase/client";
import { markConversationRead, sendMessage, sendPhotoMessage } from "./actions";
import { chatWarning, type ChatWarning } from "@/lib/chat-warning";
import { MessageMenu, PhotoViewer, ReportMessageSheet } from "./message-menu";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { shrinkPhoto } from "@/lib/client-images";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { fill, formatDateTime } from "@/i18n/format";
import { chatDay, chatDayLabel, chatTime } from "../when";
import { Spinner } from "@/components/ui/spinner";
import { MarqueeText } from "@/components/ui/marquee-text";
import { Badge } from "@/components/ui/badge";
import { NOTE_ICON, STATUS_VARIANT, type ChatBooking, type NoteKind } from "./thread-items";

export interface Msg {
  id: string;
  sender_id: string;
  type: "text" | "photo" | "location" | "booking" | "note";
  body: string | null;
  photo_url: string | null;
  location_label: string | null;
  created_at: string;
  /** Set when the sender took it back: the words are gone, a note stays. */
  unsent_at?: string | null;
  /** A safety note under the message (paying outside Sewa, bank details, a link). */
  warning?: ChatWarning | null;
  /** For a booking card. */
  booking?: ChatBooking;
  /** For a note such as "Booking accepted"; the title only when the chat has more than one booking. */
  note?: { kind: NoteKind; bookingId: string; title: string | null };
}

/** The note shown under a message with a warning. */
const WARNING_TEXT = { pay_outside: "warnPay", bank_details: "warnBank", link: "warnLink" } as const;

/** Typing: how often this side says so, and how long the other side shows it. */
const TYPING_SEND_MS = 2500;
const TYPING_SHOW_MS = 4000;

export interface BookingContext {
  id: string;
  title: string;
  scheduled_at: string;
  /** Category illustration, or null for a plain icon tile. */
  art: string | null;
}

/** Chip label and the sentence it puts in the message box. */
const QUICK_REPLIES = [
  ["quickOnWay", "replyOnWay"],
  ["quickLate", "replyLate"],
  ["quickThanks", "replyThanks"],
] as const;

/** Messages from one person within this many minutes share one time line. */
const GROUP_MINUTES = 5;

const roundButton =
  "inline-flex h-11 w-11 flex-none items-center justify-center rounded-full tap active:scale-95 disabled:opacity-50";

export function ChatThread({
  conversationId,
  currentUserId,
  otherName,
  otherAvatarUrl,
  otherVerified,
  otherLastReadAt,
  phone,
  closed = false,
  bookingContext,
  initialMessages,
  reportedIds = [],
}: {
  conversationId: string;
  currentUserId: string;
  otherName: string;
  otherAvatarUrl: string | null;
  otherVerified: boolean;
  otherLastReadAt: string | null;
  /** Only set when booking_contact() released it (a paid, accepted booking). */
  phone: string | null;
  /** No confirmed booking between them now: the messages stay, but no one can write. */
  closed?: boolean;
  bookingContext: BookingContext | null;
  initialMessages: Msg[];
  /** Messages this person has already reported. */
  reportedIds?: string[];
}) {
  const t = useT();
  const w = t.account.chat;
  const locale = useLocale();
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const localCount = useRef(0);
  const firstName = otherName.split(" ")[0];
  const [otherReadAt, setOtherReadAt] = useState(otherLastReadAt);
  const [typing, setTyping] = useState(false);
  const [menuFor, setMenuFor] = useState<Msg | null>(null);
  const [reportFor, setReportFor] = useState<Msg | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [reported, setReported] = useState(() => new Set(reportedIds));
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    const supabase = createClient();
    // Opening the chat counts as reading what arrives while it is on screen.
    const markRead = () => {
      if (document.visibilityState !== "visible") return;
      if (readTimer.current) clearTimeout(readTimer.current);
      readTimer.current = setTimeout(() => void markConversationRead(conversationId), 800);
    };
    const channel = supabase
      .channel(`conversation:${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const row = payload.new as Msg;
          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            // Our own message comes back from the server (possibly with contact
            // details hidden): it replaces the oldest local placeholder.
            if (row.sender_id === currentUserId) {
              const i = prev.findIndex((m) => m.id.startsWith("local-"));
              if (i >= 0) return [...prev.slice(0, i), ...prev.slice(i + 1), row];
            }
            return [...prev, row];
          });
          if (row.sender_id !== currentUserId) {
            setTyping(false);
            markRead();
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          // An unsent message: the words go, the note stays.
          const row = payload.new as Msg;
          setMessages((prev) => prev.map((m) => (m.id === row.id ? { ...m, ...row } : m)));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "conversations", filter: `id=eq.${conversationId}` },
        (payload) => {
          // Live read ticks: when the other person opens the chat.
          const row = payload.new as { buyer_id: string; buyer_last_read_at: string | null; seller_last_read_at: string | null };
          setOtherReadAt(row.buyer_id === currentUserId ? row.seller_last_read_at : row.buyer_last_read_at);
        },
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if ((payload as { from?: string })?.from === currentUserId) return;
        setTyping(true);
        if (typingTimer.current) clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), TYPING_SHOW_MS);
      })
      .subscribe();
    channelRef.current = channel;
    document.addEventListener("visibilitychange", markRead);
    return () => {
      document.removeEventListener("visibilitychange", markRead);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      if (readTimer.current) clearTimeout(readTimer.current);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId]);

  /** Tell the other side this person is typing, at most every few seconds. */
  function sayTyping() {
    const now = Date.now();
    if (now - lastTypingSent.current < TYPING_SEND_MS) return;
    lastTypingSent.current = now;
    void channelRef.current?.send({ type: "broadcast", event: "typing", payload: { from: currentUserId } });
  }

  function submitText(text: string) {
    if (!text.trim()) return;
    const optimistic: Msg = {
      id: `local-${(localCount.current += 1)}`,
      sender_id: currentUserId,
      type: "text",
      body: text,
      photo_url: null,
      location_label: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setDraft("");
    setError(null);
    const fd = new FormData();
    fd.set("conversation_id", conversationId);
    fd.set("body", text);
    startTransition(async () => {
      const res = await sendMessage(fd);
      if (res.error) {
        // Not sent: take the placeholder away and give the words back.
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        setDraft((d) => d || text);
        setError(res.error);
      }
    });
  }

  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("conversation_id", conversationId);
      fd.set("file", await shrinkPhoto(file));
      const res = await sendPhotoMessage(fd);
      if (res.error) setError(res.error);
    });
  }

  function pickQuickReply(sentence: string) {
    setDraft(sentence);
    draftRef.current?.focus();
  }

  const readAt = otherReadAt ? new Date(otherReadAt).getTime() : 0;
  const photos = messages.filter((m) => m.type === "photo" && m.photo_url && !m.unsent_at && !m.id.startsWith("local-"));
  const draftWarning = chatWarning(draft);

  return (
    <div className="flex min-h-[calc(100dvh_-_env(safe-area-inset-top))] flex-col sm:min-h-[calc(100dvh_-_61px)] lg:min-h-full">
      {/* On a computer the list is beside the chat, so the header stays at the top of the pane without a back button. */}
      <header className="flex items-center gap-3 px-5 pt-4 lg:sticky lg:top-0 lg:z-10 lg:border-b lg:border-border lg:bg-surface lg:pb-4">
        <BackLink
          href="/chats"
          label={t.account.chats.title}
          className={cn(roundButton, "bg-surface-muted hover:bg-hover lg:hidden")}
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </BackLink>
        <Avatar avatarUrl={otherAvatarUrl} name={otherName} />
        <h1 className="flex min-w-0 flex-1 items-center gap-1 text-[17px] leading-snug">
          <MarqueeText>{otherName}</MarqueeText>
          {otherVerified ? (
            <Icon name="verified" label={w.verified} className="flex-none text-[15px] text-success" />
          ) : null}
        </h1>
        {phone ? (
          <a
            href={`tel:${phone}`}
            aria-label={fill(w.call, { name: firstName })}
            className={cn(roundButton, "border border-border bg-surface hover:bg-hover")}
          >
            <Icon name="call" className="text-lg" />
          </a>
        ) : null}
        <Link
          href={`/chats/${conversationId}/options`}
          aria-label={w.options}
          className={cn(roundButton, "border border-border bg-surface hover:bg-hover")}
        >
          <Icon name="more_vert" className="text-lg" />
        </Link>
      </header>

      {bookingContext ? (
        <Link
          href={`/booking/${bookingContext.id}`}
          className="mx-5 mt-3 flex min-h-[56px] items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5 tap hover:bg-hover active:scale-[.98]"
        >
          {bookingContext.art ? (
            <img
              {...artImg(bookingContext.art, "37px")}
              alt=""
              className="h-auto w-[37px] flex-none rounded-lg"
            />
          ) : (
            <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
              <Icon name="work" className="text-[17px]" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <MarqueeText className="text-sm font-extrabold leading-snug">{bookingContext.title}</MarqueeText>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {formatDateTime(bookingContext.scheduled_at, locale)}
            </span>
          </span>
          <Icon name="chevron_right" className="text-[15px] text-muted-foreground" />
        </Link>
      ) : null}

      <div aria-live="polite" className="flex-1 px-5 pb-3 pt-2">
        {messages.length === 0 ? (
          <StateNote artwork="messages" className="mt-4"><p>{w.start}</p></StateNote>
        ) : null}
        {messages.map((m, i) => {
          const mine = m.sender_id === currentUserId;
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const day = chatDay(m.created_at);
          const showDay = !prev || day !== chatDay(prev.created_at);
          const startsGroup = showDay || !sameGroup(prev, m);
          const endsGroup = !next || chatDay(next.created_at) !== day || !sameGroup(m, next);

          // Their text in this group, for the Translate link.
          let groupText = "";
          if (endsGroup && !mine) {
            let j = i;
            while (j > 0 && chatDay(messages[j - 1].created_at) === day && sameGroup(messages[j - 1], messages[j])) j--;
            groupText = messages
              .slice(j, i + 1)
              .filter((x) => x.type === "text" && x.body)
              .map((x) => x.body)
              .join("\n");
          }

          const sending = m.id.startsWith("local-");
          const read = !sending && readAt >= new Date(m.created_at).getTime();
          const dayLine = showDay ? (
            <p className="mb-2 mt-4 text-center text-[11px] font-extrabold text-muted-foreground">
              {chatDayLabel(m.created_at, locale, w)}
            </p>
          ) : null;

          if (m.type === "booking" && m.booking) {
            const b = m.booking;
            return (
              <div key={m.id}>
                {dayLine}
                <Link
                  href={`/booking/${b.id}`}
                  className="mx-auto mt-3 block w-full max-w-[360px] overflow-hidden rounded-xl border border-border bg-surface tap hover:bg-hover active:scale-[.98]"
                >
                  <span className="flex items-center gap-3 px-3.5 pb-2.5 pt-3">
                    {b.art ? (
                      <img {...artImg(b.art, "37px")} alt="" className="h-auto w-[37px] flex-none rounded-lg" />
                    ) : (
                      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                        <Icon name="work" className="text-[17px]" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-extrabold text-muted-foreground">
                        {fill(w.bookedAt, { time: chatTime(m.created_at, locale) })}
                      </span>
                      <MarqueeText className="text-sm font-extrabold leading-snug">{b.title}</MarqueeText>
                    </span>
                    <Badge variant={STATUS_VARIANT[b.status]} className="flex-none">
                      {t.status[b.status]}
                    </Badge>
                  </span>
                  <span className="flex items-center gap-2 border-t border-border px-3.5 py-2.5 text-xs">
                    <Icon name="calendar_month" className="text-[15px] text-muted-foreground" />
                    <span className="min-w-0 flex-1">{formatDateTime(b.scheduled_at, locale)}</span>
                    <span className="font-extrabold">{w.viewBooking}</span>
                    <Icon name="chevron_right" className="text-[15px] text-muted-foreground" />
                  </span>
                </Link>
              </div>
            );
          }

          if (m.type === "note" && m.note) {
            const n = m.note;
            return (
              <div key={m.id}>
                {dayLine}
                <p className="mx-auto mt-3 flex w-fit max-w-[92%] items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-center text-[12px] font-semibold leading-snug text-muted-foreground">
                  <Icon name={NOTE_ICON[n.kind]} className="flex-none text-[14px]" />
                  <span className="min-w-0">
                    {w.notes[n.kind]}
                    {n.title ? ` · ${n.title}` : ""}
                    {` · ${chatTime(m.created_at, locale)}`}
                  </span>
                </p>
              </div>
            );
          }

          return (
            <div key={m.id}>
              {dayLine}
              <div
                className={cn(
                  "flex flex-col",
                  mine ? "items-end" : "items-start",
                  startsGroup ? "mt-3" : "mt-1",
                )}
              >
                {m.unsent_at ? (
                  <button
                    type="button"
                    onClick={() => setMenuFor(m)}
                    aria-haspopup="dialog"
                    className="inline-flex max-w-[86%] items-center gap-1.5 rounded-2xl border border-dashed border-border-strong px-3.5 py-2.5 text-[13px] italic text-muted-foreground"
                  >
                    <Icon name="block" className="text-[15px]" />
                    {mine ? w.unsentMine : w.unsentTheirs}
                  </button>
                ) : m.type === "photo" && m.photo_url ? (
                  <button
                    type="button"
                    onClick={() => {
                      const at = photos.findIndex((p) => p.id === m.id);
                      if (at >= 0) setViewer(at);
                    }}
                    aria-label={w.viewPhoto}
                    className="max-w-[70%] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <img
                      src={`/chats/photo/${m.id}`}
                      alt={w.sharedPhoto}
                      className="max-h-[280px] rounded-xl border border-border bg-surface-muted object-contain"
                    />
                  </button>
                ) : m.type === "location" ? (
                  <span className="inline-flex max-w-[86%] items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-[13px] font-semibold text-foreground">
                    <Icon name="location_on" className="text-base" />
                    <MarqueeText>{m.location_label ?? w.location}</MarqueeText>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMenuFor(m)}
                    aria-haspopup="dialog"
                    className={cn(
                      "max-w-[86%] select-text whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-left text-sm leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:max-w-[70%]",
                      mine ? "bg-control text-control-foreground" : "border border-border bg-surface text-foreground",
                    )}
                  >
                    {m.body}
                  </button>
                )}
                {m.warning && !m.unsent_at ? (
                  <p className="mt-1.5 flex max-w-[86%] items-start gap-1.5 rounded-xl bg-warning-bg px-3 py-2 text-[12px] font-semibold leading-snug text-warning lg:max-w-[70%]">
                    <Icon name="shield" className="mt-px flex-none text-[14px]" />
                    <span>{w[WARNING_TEXT[m.warning]]}</span>
                  </p>
                ) : null}
                {!mine && reported.has(m.id) ? (
                  <span className="mt-1 inline-flex items-center gap-1 px-1 text-[11px] font-extrabold text-danger">
                    <Icon name="flag" className="text-[12px]" />
                    {w.reported}
                  </span>
                ) : null}
                {endsGroup ? (
                  <span className="mt-1 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
                    {chatTime(m.created_at, locale)}
                    {mine ? (
                      sending ? (
                        <Icon name="schedule" label={w.sending} className="text-[13px]" />
                      ) : read ? (
                        <Icon name="done_all" label={w.read} className="text-[15px] text-foreground" />
                      ) : (
                        <Icon name="check" label={w.sent} className="text-[13px]" />
                      )
                    ) : groupText ? (
                      <a
                        href={`https://translate.google.com/?sl=auto&tl=${locale}&text=${encodeURIComponent(groupText)}&op=translate`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-1 inline-flex min-h-6 items-center text-[11px] font-extrabold text-foreground underline-offset-2 hover:underline"
                      >
                        {w.translate}
                      </a>
                    ) : null}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
        {typing && !closed ? (
          <p aria-live="polite" className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-[13px] text-muted-foreground">
            <span aria-hidden className="typing-dots inline-flex gap-1">
              <i />
              <i />
              <i />
            </span>
            {fill(w.typing, { name: firstName })}
          </p>
        ) : null}
      </div>

      {/* Phones: no tab bar on an open chat, so the message box sits at the very bottom, above the home indicator. */}
      {closed ? (
        <div className="sticky bottom-0 z-10 bg-background px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 lg:border-t lg:border-border lg:bg-surface lg:pb-4 lg:pt-3">
          <p className="flex items-start gap-2 rounded-xl bg-surface-muted p-3.5 text-[13px] leading-relaxed text-muted-foreground">
            <Icon name="lock" className="mt-px flex-none text-base" />
            {w.closed}
          </p>
        </div>
      ) : (
      <div className="sticky bottom-0 z-10 bg-background px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 lg:border-t lg:border-border lg:bg-surface lg:pb-4 lg:pt-3">
        <div role="group" aria-label={w.quickReplies} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2">
          {QUICK_REPLIES.map(([label, sentence]) => (
            <button
              key={label}
              type="button"
              onClick={() => pickQuickReply(w[sentence])}
              className="min-h-11 flex-none rounded-full border border-border bg-surface px-4 text-[13px] font-extrabold text-foreground tap hover:bg-hover active:scale-95"
            >
              {w[label]}
            </button>
          ))}
        </div>

        {draftWarning === "pay_outside" || draftWarning === "bank_details" ? (
          <p className="mb-2 flex items-start gap-1.5 text-xs font-semibold leading-snug text-warning">
            <Icon name="shield" className="mt-px flex-none text-[14px]" />
            {w.draftWarn}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mb-2 text-xs font-semibold text-danger">
            {error}
          </p>
        ) : null}

        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submitText(draft);
          }}
        >
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={pending}
            aria-label={w.addPhoto}
            className={cn(roundButton, "border border-border bg-surface hover:bg-hover")}
          >
            <Icon name="add" className="text-xl" />
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
          <input
            ref={draftRef}
            id="chat-draft"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (e.target.value) sayTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submitText(draft);
              }
            }}
            placeholder={fill(w.placeholder, { name: firstName })}
            aria-label={fill(w.placeholder, { name: firstName })}
            enterKeyHint="send"
            autoComplete="off"
            maxLength={2000}
            className="min-h-11 w-full min-w-0 flex-1 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground/55 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          <button
            type="submit"
            disabled={pending || !draft.trim()}
            aria-label={w.send}
            className={cn(roundButton, "bg-brand text-brand-foreground")}
          >
            {pending ? <Spinner /> : <Icon name="send" className="text-lg" />}
          </button>
        </form>
      </div>
      )}
      <div ref={bottomRef} className="scroll-mb-32 lg:scroll-mb-0" />

      {menuFor ? (
        <MessageMenu
          msg={menuFor}
          mine={menuFor.sender_id === currentUserId}
          reported={reported.has(menuFor.id)}
          otherFirstName={firstName}
          onClose={() => setMenuFor(null)}
          onUnsent={(id) =>
            setMessages((prev) =>
              prev.map((m) => (m.id === id ? { ...m, body: null, photo_url: null, warning: null, unsent_at: new Date().toISOString() } : m)),
            )
          }
          onHidden={(id) => setMessages((prev) => prev.filter((m) => m.id !== id))}
          onReport={() => {
            setReportFor(menuFor);
            setMenuFor(null);
          }}
        />
      ) : null}
      {reportFor ? (
        <ReportMessageSheet
          msg={reportFor}
          otherFirstName={firstName}
          onClose={() => setReportFor(null)}
          onReported={(id) => setReported((prev) => new Set(prev).add(id))}
        />
      ) : null}
      {viewer !== null && photos.length ? (
        <PhotoViewer
          photos={photos}
          start={Math.min(viewer, photos.length - 1)}
          onClose={() => setViewer(null)}
          onOptions={(m) => {
            setViewer(null);
            setMenuFor(m);
          }}
        />
      ) : null}
    </div>
  );
}

/** Same sender, close together in time. */
function sameGroup(a: Msg, b: Msg): boolean {
  return (
    a.sender_id === b.sender_id &&
    Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) <= GROUP_MINUTES * 60_000
  );
}
