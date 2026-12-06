"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { createClient } from "@/lib/supabase/client";
import { sendMessage, sendPhotoMessage } from "./actions";
import { shrinkPhoto } from "@/lib/client-images";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { dateTag, fill } from "@/i18n/format";

interface Msg {
  id: string;
  sender_id: string;
  type: "text" | "photo" | "location";
  body: string | null;
  photo_url: string | null;
  location_label: string | null;
  created_at: string;
}

const QUICK_REPLIES = ["quickOnWay", "quickLate", "quickThanks"] as const;

export function ChatThread({
  conversationId,
  currentUserId,
  otherName,
  bookingContext,
  initialMessages,
}: {
  conversationId: string;
  currentUserId: string;
  otherName: string;
  bookingContext: { id: string; title: string; scheduled_at: string } | null;
  initialMessages: Msg[];
}) {
  const t = useT();
  const locale = useLocale();
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const localCount = useRef(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    const supabase = createClient();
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
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId]);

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
    const fd = new FormData();
    fd.set("conversation_id", conversationId);
    fd.set("body", text);
    startTransition(async () => {
      await sendMessage(fd);
    });
  }

  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("conversation_id", conversationId);
      fd.set("file", await shrinkPhoto(file));
      await sendPhotoMessage(fd);
    });
  }


  return (
    <div>
      <AppHeader title={otherName} backHref="/chats" backLabel={t.account.chats.title} />

      <div className="px-5 pt-4">
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/chats/${conversationId}/options`}
            className={buttonVariants({ variant: "secondary" })}
          >
            <Icon name="settings" />
            {t.account.chat.options}
          </Link>
        </div>

        {bookingContext ? (
          <Link
            href={`/booking/${bookingContext.id}`}
            className="mt-3 flex min-h-[55px] items-center gap-[11px] rounded-xl border border-border bg-surface px-3.5 py-2.5 transition-colors hover:bg-formula"
          >
            <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
              <Icon name="event" className="text-[17px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-extrabold leading-snug">{bookingContext.title}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {new Date(bookingContext.scheduled_at).toLocaleString(dateTag(locale), {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </span>
            <Icon name="chevron_right" className="text-[15px]" />
          </Link>
        ) : null}

        <div aria-live="polite" className="min-h-[200px] pb-2 pt-3">
          {messages.length === 0 ? (
            <p className="mt-8 text-center text-xs text-muted-foreground">
              {t.account.chat.start}
            </p>
          ) : null}
          {messages.map((m, i) => {
            const mine = m.sender_id === currentUserId;
            const day = new Date(m.created_at).toDateString();
            const showDay = i === 0 || day !== new Date(messages[i - 1].created_at).toDateString();
            return (
              <div key={m.id}>
                {showDay ? (
                  <p className="mb-1 mt-3 text-[11px] font-bold text-muted-foreground">
                    {new Date(m.created_at).toLocaleDateString(dateTag(locale), { dateStyle: "medium" })}
                  </p>
                ) : null}
                <div className={cn("my-[7px] flex flex-col", mine ? "items-end" : "items-start")}>
                  {m.type === "photo" && m.photo_url ? (
                    <img
                      src={`/chats/photo/${m.id}`}
                      alt={t.account.chat.sharedPhoto}
                      className="max-w-[70%] rounded-[11px] border border-border object-cover"
                    />
                  ) : m.type === "location" ? (
                    <div
                      className={cn(
                        "flex items-center gap-1.5 rounded-[11px] px-3 py-2.5",
                        mine ? "bg-info-bg text-info" : "bg-surface-muted text-foreground",
                      )}
                    >
                      <Icon name="location_on" className="text-base" />
                      <span className="text-[13px]">{m.location_label ?? t.account.chat.location}</span>
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "max-w-[86%] whitespace-pre-wrap break-words rounded-[11px] px-3 py-2.5 leading-snug",
                        mine ? "bg-info-bg text-info" : "bg-surface-muted text-foreground",
                      )}
                    >
                      {m.body}
                    </div>
                  )}
                  <span className="mt-1 flex items-center gap-2 px-1 text-[10px] text-muted-foreground">
                    {new Date(m.created_at).toLocaleTimeString(dateTag(locale), {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                    {!mine && m.type === "text" && m.body ? (
                      <a
                        href={`https://translate.google.com/?sl=auto&tl=${locale}&text=${encodeURIComponent(m.body)}&op=translate`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-6 items-center text-[11px] font-extrabold text-foreground underline-offset-2 hover:underline"
                      >
                        {t.account.chat.translate}
                      </a>
                    ) : null}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {QUICK_REPLIES.map((key) => t.account.chat[key]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => submitText(q)}
              className="min-h-[41px] flex-none rounded-full bg-surface-muted px-4 text-[13px] font-extrabold text-foreground transition-colors hover:bg-hover"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            submitText(draft);
          }}
        >
          <label htmlFor="chat-draft" className="mb-1.5 block text-xs font-extrabold">
            {fill(t.account.chat.placeholder, { name: otherName.split(" ")[0] })}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={pending}
              aria-label={t.account.chat.addPhoto}
              className={buttonVariants({ variant: "secondary", size: "icon", className: "flex-none" })}
            >
              <Icon name="photo_camera" className="text-lg" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
            <input
              id="chat-draft"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submitText(draft);
                }
              }}
              autoComplete="off"
              className="min-h-[46px] w-full min-w-0 flex-1 rounded-lg border border-border bg-surface-muted px-3 text-sm font-semibold text-foreground placeholder:font-medium placeholder:text-muted-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </div>
          <button
            type="submit"
            disabled={pending || !draft.trim()}
            className={buttonVariants({ block: true, className: "mt-3" })}
          >
            <Icon name="send" className="text-lg" />
            {t.account.chat.send}
          </button>
        </form>
        <div ref={bottomRef} className="scroll-mb-32" />
      </div>
    </div>
  );
}
