"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { useLocale, useT } from "@/i18n/client";
import { fill, formatDateTime } from "@/i18n/format";
import { cn } from "@/lib/utils";
import type { SupportStatus } from "@/lib/support";
import { rateHelpChat, replyHelpChat } from "../actions";

export type HelpMsg = { id: string; sender_id: string | null; from_staff: boolean; body: string; created_at: string };

export function HelpThread({
  ticketId,
  status,
  rated,
  initial,
  staffNames,
  hoursNote,
  safety,
}: {
  ticketId: string;
  status: SupportStatus;
  rated: boolean;
  initial: HelpMsg[];
  staffNames: Record<string, string>;
  hoursNote: string;
  safety: boolean;
}) {
  const t = useT();
  const s = t.support;
  const locale = useLocale();
  const router = useRouter();
  // A refresh after sending brings the saved list; keep any live ones not in it yet.
  const [live, setLive] = useState<HelpMsg[]>([]);
  const messages = [...initial, ...live.filter((m) => !initial.some((x) => x.id === m.id))];
  const [draft, setDraft] = useState("");
  const [sending, startSend] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [messages.length]);

  // Staff replies arrive live; a refresh brings the new status with them.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`help:${ticketId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages", filter: `ticket_id=eq.${ticketId}` },
        (payload) => {
          const row = payload.new as HelpMsg & { internal?: boolean };
          if (row.internal) return;
          setLive((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
          if (row.from_staff) router.refresh();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ticketId, router]);

  function send() {
    const body = draft.trim();
    if (!body) return;
    startSend(async () => {
      const res = await replyHelpChat(ticketId, body);
      if (res.error) {
        toast(res.error);
        return;
      }
      setDraft("");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 px-5 pb-4 pt-4">
        <p
          className={cn(
            "mx-auto mb-4 max-w-sm rounded-xl px-3 py-2 text-center text-xs font-semibold",
            safety ? "bg-danger-bg text-danger" : "bg-surface-muted text-muted-foreground",
          )}
        >
          {hoursNote}
        </p>
        <ul className="flex flex-col gap-3">
          {messages.map((m) => {
            const mine = !m.from_staff;
            const who = mine ? s.you : m.sender_id && staffNames[m.sender_id] ? fill(s.staffName, { name: staffNames[m.sender_id] }) : s.staff;
            return (
              <li key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                <span className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-muted-foreground">
                  {mine ? null : <Icon name="support_agent" className="text-sm" />}
                  {who}
                </span>
                <p
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug [overflow-wrap:anywhere]",
                    mine ? "rounded-br-md bg-control text-control-foreground" : "rounded-bl-md border border-border bg-surface",
                  )}
                >
                  {m.body}
                </p>
                <span suppressHydrationWarning className="mt-1 text-[11px] text-muted-foreground">
                  {formatDateTime(m.created_at, locale)}
                </span>
              </li>
            );
          })}
        </ul>
        {status === "solved" ? (
          <div className="mt-5 flex flex-col gap-3">
            <p className="flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-muted-foreground">
              <Icon name="check_circle" className="text-base text-success" />
              {s.solvedNote}
            </p>
            {rated ? null : <RateHelp ticketId={ticketId} />}
          </div>
        ) : null}
        <div ref={end} />
      </div>
      <div className="sticky bottom-0 border-t border-border bg-background px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <div className="flex items-end gap-2">
          <label htmlFor="help-reply" className="sr-only">
            {s.messageLabel}
          </label>
          <Textarea
            id="help-reply"
            rows={1}
            maxLength={2000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={s.messagePlaceholder}
            className="max-h-40 min-h-12 flex-1 resize-none"
          />
          <Button
            type="button"
            size="icon"
            onClick={send}
            loading={sending}
            disabled={sending || !draft.trim()}
            aria-label={s.send}
          >
            <Icon name="send" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function RateHelp({ ticketId }: { ticketId: string }) {
  const t = useT();
  const s = t.support;
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState("");
  const [busy, start] = useTransition();
  function submit() {
    start(async () => {
      const res = await rateHelpChat(ticketId, stars, note);
      if (res.error) {
        toast(res.error);
        return;
      }
      toast(s.rated);
      router.refresh();
    });
  }
  return (
    <section className="rounded-xl border border-border bg-surface p-3.5">
      <h2 className="text-[17px]">{s.rateTitle}</h2>
      <div role="radiogroup" aria-label={s.rateTitle} className="mt-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={fill(s.rateStars, { n })}
            onClick={() => setStars(n)}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon name="star" filled={n <= stars} className={cn("text-[26px]", n <= stars ? "text-brand" : "text-muted-foreground")} />
          </button>
        ))}
      </div>
      <label htmlFor="rate-note" className="mt-2 block text-[13px] font-extrabold">
        {s.rateNote}
      </label>
      <Textarea id="rate-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5" />
      <Button type="button" block className="mt-3" onClick={submit} loading={busy} disabled={busy || stars === 0}>
        {s.rateSend}
      </Button>
    </section>
  );
}
