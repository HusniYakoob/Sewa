"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

/**
 * How firmly an action asks before it runs. Sewa's rule:
 *  1 - one question: ordinary changes that are easy to change back.
 *  2 - two steps: money, other people, or anything that cannot be taken back.
 *  3 - two steps, then type a word: the most serious actions (deleting an
 *      account, bans, bank details, console money moves). The word typed is
 *      sent with the form as `confirm`, so the server checks it too.
 */
export type ConfirmLevel = 1 | 2 | 3;

export type ConfirmSpec = {
  title: string;
  body?: string;
  /** The final button, named for what it does ("Cancel Booking", not "OK"). */
  confirmLabel: string;
  tone?: "default" | "danger";
  level?: ConfirmLevel;
  /** Second step (levels 2 and 3); a general "Are You Sure?" when left out. */
  sureTitle?: string;
  sureBody?: string;
  /** Level 3: the word to type, in capitals (DELETE, BAN). */
  word?: string;
  /** Overrides the default Cancel / Go Back / Continue labels (the console uses English). */
  labels?: { cancel?: string; goBack?: string; next?: string; sureTitle?: string; sureBody?: string; typeLabel?: string; typeHint?: string; step?: string };
};

export function ConfirmDialog({
  spec,
  onCancel,
  onConfirm,
}: {
  spec: ConfirmSpec;
  onCancel: () => void;
  onConfirm: (typed: string) => void;
}) {
  const base = useT().common.confirm;
  const w = { ...base, ...spec.labels };
  const level = spec.level ?? 1;
  const total = level === 1 ? 1 : 2;
  const danger = spec.tone === "danger";
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(1);
  const [typed, setTyped] = useState("");
  const titleId = useId();
  const bodyId = useId();
  const inputId = useId();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    // Escape and Tab belong to this dialog: a sheet or drawer underneath that
    // listens on the document must not close or move focus as well. (The
    // dialog's own cancel event still fires.)
    const keep = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Tab") e.stopPropagation();
    };
    d?.addEventListener("keydown", keep);
    return () => {
      d?.removeEventListener("keydown", keep);
      root.style.overflow = before;
    };
  }, []);

  const word = (spec.word ?? "").toUpperCase();
  const matches = level < 3 || typed.trim().toUpperCase() === word;
  const last = step === total;
  const title = step === 1 ? spec.title : spec.sureTitle ?? w.sureTitle;
  const body = step === 1 ? spec.body : spec.sureBody ?? w.sureBody;

  const primary = cn(
    "flex min-h-12 w-full items-center justify-center rounded-xl border px-4 text-[15px] font-extrabold tap active:scale-[.98] disabled:pointer-events-none disabled:border-border disabled:bg-surface-muted disabled:text-muted-foreground",
    danger && last
      ? "border-danger bg-danger text-danger-foreground hover:opacity-90"
      : "border-brand bg-brand text-brand-foreground hover:bg-brand-hover",
  );
  const secondary =
    "flex min-h-12 w-full items-center justify-center rounded-xl border border-border-strong bg-surface px-4 text-[15px] font-extrabold tap hover:bg-formula active:scale-[.98]";

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={body ? bodyId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      className="confirm-sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 text-foreground backdrop:bg-black/55 sm:m-auto sm:max-w-[440px]"
    >
      <div className="rounded-t-[28px] bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-float sm:rounded-[28px] sm:p-6">
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-border-strong sm:hidden" />
        <div className="flex items-start gap-3.5">
          <span
            aria-hidden
            className={cn(
              "flex h-11 w-11 flex-none items-center justify-center rounded-full",
              danger ? "bg-danger-bg text-danger" : "bg-brand-tint text-brand-tint-foreground",
            )}
          >
            <Icon name={danger ? "warning" : step === 2 ? "shield" : "info"} className="text-[21px]" />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            {total > 1 ? (
              <p className="mb-1 text-[12px] font-extrabold text-muted-foreground">
                {fill(w.step, { n: step, total })}
              </p>
            ) : null}
            <h2 id={titleId} className="text-[20px] leading-tight">
              {title}
            </h2>
            {body ? (
              <p id={bodyId} className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-muted-foreground">
                {body}
              </p>
            ) : null}
          </div>
        </div>

        {level === 3 && step === 2 ? (
          <div className="mt-5">
            <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-extrabold">
              {fill(w.typeLabel, { word })}
            </label>
            <input
              id={inputId}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (matches) onConfirm(typed.trim().toUpperCase());
                }
              }}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={word}
              className="min-h-12 w-full rounded-xl border border-border bg-surface-muted px-4 text-[16px] font-extrabold tracking-[0.12em] placeholder:font-semibold placeholder:tracking-[0.12em] placeholder:text-muted-foreground/50 focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">{w.typeHint}</p>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row">
          <button
            type="button"
            autoFocus={!(level === 3 && step === 2)}
            onClick={() => (step === 1 ? onCancel() : (setStep(1), setTyped("")))}
            className={secondary}
          >
            {step === 1 ? w.cancel : w.goBack}
          </button>
          <button
            type="button"
            disabled={last && !matches}
            onClick={() => (last ? onConfirm(typed.trim().toUpperCase()) : setStep(2))}
            className={primary}
          >
            {last ? spec.confirmLabel : w.next}
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
