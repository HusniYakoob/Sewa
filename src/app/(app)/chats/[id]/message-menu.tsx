"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Sheet } from "@/components/ui/sheet";
import { Icon } from "@/components/ui/icon";
import { Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { hideMessage, reportMessage, unsendMessage } from "./actions";
import type { Msg } from "./chat-thread";

/** How long after sending a message can be unsent (the database holds the same rule). */
export const UNSEND_MINUTES = 10;

const row =
  "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-extrabold hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

export function canUnsend(m: Msg, mine: boolean): boolean {
  return (
    mine &&
    !m.unsent_at &&
    !m.id.startsWith("local-") &&
    (m.type === "text" || m.type === "photo") &&
    Date.now() - new Date(m.created_at).getTime() < UNSEND_MINUTES * 60_000
  );
}

/**
 * What can be done with one message: copy it, unsend it (yours, within 10
 * minutes), delete it from your own chat, or report it (theirs).
 */
export function MessageMenu({
  msg,
  mine,
  reported,
  otherFirstName,
  onClose,
  onUnsent,
  onHidden,
  onReport,
}: {
  msg: Msg;
  mine: boolean;
  reported: boolean;
  otherFirstName: string;
  onClose: () => void;
  onUnsent: (id: string) => void;
  onHidden: (id: string) => void;
  onReport: () => void;
}) {
  const t = useT();
  const w = t.account.chat;
  const [busy, setBusy] = useState<"unsend" | "hide" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const run = (kind: "unsend" | "hide") => {
    setBusy(kind);
    setError(null);
    startTransition(async () => {
      const res = kind === "unsend" ? await unsendMessage(msg.id) : await hideMessage(msg.id);
      setBusy(null);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (kind === "unsend") onUnsent(msg.id);
      else onHidden(msg.id);
      onClose();
    });
  };

  const copyable = msg.type === "text" && !msg.unsent_at && Boolean(msg.body);

  return (
    <Sheet title={w.messageOptions} closeLabel={w.close} onClose={onClose}>
      <ul className="-mx-3 flex flex-col">
        {copyable ? (
          <li>
            <button
              type="button"
              className={row}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(msg.body ?? "");
                  toast(w.copied);
                } catch {
                  /* Copying is not allowed here: nothing to do. */
                }
                onClose();
              }}
            >
              <Icon name="content_copy" className="text-[20px] text-muted-foreground" />
              {w.copy}
            </button>
          </li>
        ) : null}
        {canUnsend(msg, mine) ? (
          <li>
            <button type="button" className={row} disabled={busy !== null} onClick={() => run("unsend")}>
              {busy === "unsend" ? <Spinner /> : <Icon name="undo" className="text-[20px] text-muted-foreground" />}
              <span className="min-w-0 flex-1">
                <span className="block">{w.unsend}</span>
                <span className="block text-xs font-semibold leading-snug text-muted-foreground">{w.unsendNote}</span>
              </span>
            </button>
          </li>
        ) : null}
        {!msg.id.startsWith("local-") ? (
          <li>
            <button type="button" className={row} disabled={busy !== null} onClick={() => run("hide")}>
              {busy === "hide" ? <Spinner /> : <Icon name="delete" className="text-[20px] text-muted-foreground" />}
              <span className="min-w-0 flex-1">
                <span className="block">{w.deleteForMe}</span>
                <span className="block text-xs font-semibold leading-snug text-muted-foreground">
                  {fill(w.deleteForMeNote, { name: otherFirstName })}
                </span>
              </span>
            </button>
          </li>
        ) : null}
        {!mine && !msg.unsent_at ? (
          <li>
            <button type="button" className={cn(row, "text-danger")} disabled={reported} onClick={onReport}>
              <Icon name="flag" className="text-[20px]" />
              <span className="min-w-0 flex-1">
                <span className="block">{reported ? w.reported : w.reportMessage}</span>
                {reported ? (
                  <span className="block text-xs font-semibold leading-snug text-muted-foreground">{w.reportedDone}</span>
                ) : null}
              </span>
            </button>
          </li>
        ) : null}
      </ul>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </Sheet>
  );
}

const REASONS = [
  ["pay_outside", "reasonPayOutside"],
  ["scam", "reasonScam"],
  ["rude", "reasonRude"],
  ["threat", "reasonThreat"],
  ["other", "reasonOther"],
] as const;

/** Report one message: a reason, an optional note, sent with a copy of the message. */
export function ReportMessageSheet({
  msg,
  otherFirstName,
  onClose,
  onReported,
}: {
  msg: Msg;
  otherFirstName: string;
  onClose: () => void;
  onReported: (id: string) => void;
}) {
  const t = useT();
  const w = t.account.chat;
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const send = () => {
    if (!reason) {
      setError(w.chooseReason);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await reportMessage(msg.id, reason, note);
      if (res.error) {
        setError(res.error);
        return;
      }
      onReported(msg.id);
      toast(w.reportedDone);
      onClose();
    });
  };

  return (
    <Sheet title={w.reportTitle} body={fill(w.reportBody, { name: otherFirstName })} closeLabel={w.close} onClose={onClose}>
      {msg.type === "text" && msg.body ? (
        <p className="mb-3 line-clamp-3 rounded-xl border border-border bg-surface-muted px-3.5 py-2.5 text-sm leading-snug">
          {msg.body}
        </p>
      ) : null}
      <fieldset>
        <legend className="sr-only">{w.reportTitle}</legend>
        <div className="flex flex-col gap-2">
          {REASONS.map(([value, label]) => (
            <label
              key={value}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 text-[15px] font-extrabold",
                reason === value ? "border-foreground bg-surface-muted" : "border-border bg-surface hover:bg-hover",
              )}
            >
              <input
                type="radio"
                name="reason"
                value={value}
                checked={reason === value}
                onChange={() => setReason(value)}
                className="h-4 w-4 accent-[var(--color-foreground)]"
              />
              {w[label]}
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor="report-note" className="mt-4 block text-sm font-extrabold">
        {w.reportNote}
      </label>
      <Textarea
        id="report-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        rows={3}
        className="mt-1.5"
      />
      {error ? (
        <p role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={send}
        disabled={pending}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-danger px-5 text-[15px] font-extrabold text-danger-foreground tap active:scale-[.98] disabled:opacity-60"
      >
        {pending ? <Spinner /> : null}
        {w.reportSend}
      </button>
    </Sheet>
  );
}

/**
 * The chat's photos full screen: one at a time, with previous and next, the
 * arrow keys, and a swipe on a phone. The options button opens the message menu.
 */
export function PhotoViewer({
  photos,
  start,
  onClose,
  onOptions,
}: {
  photos: Msg[];
  start: number;
  onClose: () => void;
  onOptions: (m: Msg) => void;
}) {
  const t = useT();
  const w = t.account.chat;
  const [i, setI] = useState(start);
  const [touchX, setTouchX] = useState<number | null>(null);
  const total = photos.length;
  const go = (d: number) => setI((n) => Math.min(total - 1, Math.max(0, n + d)));

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "Escape") onClose();
    };
    addEventListener("keydown", key);
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", key);
      root.style.overflow = before;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const m = photos[i];
  if (!m) return null;
  const circle =
    "flex h-11 w-11 flex-none items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30";

  // On the page itself, so no moving parent can shift it.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={fill(w.photoOf, { n: String(i + 1), total: String(total) })}
      className="fixed inset-0 z-[80] flex flex-col bg-black/95 text-white"
      onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const end = e.changedTouches[0]?.clientX;
        if (touchX !== null && end !== undefined && Math.abs(end - touchX) > 50) go(end < touchX ? 1 : -1);
        setTouchX(null);
      }}
    >
      <div className="flex items-center gap-2 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label={w.close} className={circle}>
          <Icon name="close" className="text-[20px]" />
        </button>
        <p className="flex-1 text-center text-sm font-extrabold tabular-nums">
          {fill(w.photoOf, { n: String(i + 1), total: String(total) })}
        </p>
        <button type="button" onClick={() => onOptions(m)} aria-label={w.messageOptions} className={circle}>
          <Icon name="more_vert" className="text-[20px]" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        <img
          key={m.id}
          src={`/chats/photo/${m.id}`}
          alt={w.sharedPhoto}
          className="max-h-full max-w-full select-none object-contain"
          draggable={false}
        />
        {total > 1 ? (
          <>
            <button type="button" onClick={() => go(-1)} disabled={i === 0} aria-label={w.previous} className={cn(circle, "absolute left-3 hidden sm:flex")}>
              <Icon name="chevron_left" className="text-[22px]" />
            </button>
            <button type="button" onClick={() => go(1)} disabled={i === total - 1} aria-label={w.next} className={cn(circle, "absolute right-3 hidden sm:flex")}>
              <Icon name="chevron_right" className="text-[22px]" />
            </button>
          </>
        ) : null}
      </div>
      <div className="h-[max(16px,env(safe-area-inset-bottom))]" />
    </div>,
    document.body,
  );
}
