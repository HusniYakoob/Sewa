"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { MARKS } from "@/components/tasks/task-actions";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { applyInviteCode, type CreditState } from "@/lib/server/credit-actions";
import { ErrorLine, Notice, fieldClass } from "@/app/(app)/booking/[id]/booking-ui";

const noop = () => () => {};

/** The person's code with WhatsApp, Copy Link and the phone's own share. */
export function InviteShare({ code, link }: { code: string; link: string }) {
  const c = useT().credit;
  const [copied, setCopied] = useState(false);
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const text = fill(c.shareText, { code, link });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast(c.copied);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(c.copy, link);
    }
  };
  const round =
    "group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center text-[11px] font-extrabold leading-tight focus-visible:outline-none";
  const disc =
    "flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-foreground transition-colors group-hover:bg-hover group-focus-visible:ring-2 group-focus-visible:ring-ring";
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full rounded-xl border border-dashed border-border-strong bg-surface px-4 py-3 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">{c.codeLabel}</p>
        <p className="mt-1 font-mono text-[28px] font-extrabold tracking-[.22em]">{code}</p>
      </div>
      <ul className="flex justify-center gap-6">
        <li>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={round}
          >
            <span className={disc}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="currentColor">
                <path d={MARKS.whatsapp} />
              </svg>
            </span>
            {c.shareWhatsApp}
          </a>
        </li>
        <li>
          <button type="button" onClick={copy} className={round}>
            <span className={disc}>
              <Icon name={copied ? "check" : "content_copy"} className="text-[20px]" />
            </span>
            {copied ? c.copied : c.copy}
          </button>
        </li>
        {canShare ? (
          <li>
            <button
              type="button"
              onClick={() => navigator.share({ title: c.inviteTitle, text, url: link }).catch(() => undefined)}
              className={round}
            >
              <span className={disc}>
                <Icon name="share" className="text-[20px]" />
              </span>
              {c.share}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Joined in the last 30 days without a code: add a friend's. */
export function HaveCodeForm({ initial }: { initial: string }) {
  const c = useT().credit;
  const [state, action, pending] = useActionState<CreditState, FormData>(applyInviteCode, {});
  const [code, setCode] = useState(initial);
  if (state.ok) {
    return (
      <Notice tone="success" icon="check_circle">
        {state.message}
      </Notice>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2.5">
      <label htmlFor="invite-code" className="text-xs font-extrabold">
        {c.codeInput}
      </label>
      <input
        id="invite-code"
        name="code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
        placeholder={c.codePlaceholder}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        className={`${fieldClass} font-mono tracking-[.18em]`}
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button
        type="submit"
        variant="secondary"
        block
        loading={pending}
        disabled={pending || code.trim().length < 6}
        confirm={{ title: c.askApply.title, body: c.askApply.body, confirmLabel: c.applyCode }}
      >
        {pending ? c.applying : c.applyCode}
      </Button>
    </form>
  );
}
