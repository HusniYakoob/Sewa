"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  sendEmailChangeCode,
  verifyEmailChangeCode,
  type EmailChangeState,
} from "./actions";
import { CodeBoxes, FieldLabel, FormError, Rich, clock, useCode, useCooldown } from "@/app/(auth)/parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

const RESEND_SECONDS = 30;

export function EmailForm({ current }: { current: string | null }) {
  const t = useT();
  const [sent, send, sending] = useActionState<EmailChangeState, FormData>(sendEmailChangeCode, {});
  const [checked, check, checking] = useActionState<EmailChangeState, FormData>(verifyEmailChangeCode, {});
  const [email, setEmail] = useState("");
  // The address the last code went to; cleared to edit the address again.
  const [sentTo, setSentTo] = useState<string | undefined>(undefined);
  const [, setCode, complete] = useCode(checked);
  const [seconds, restart] = useCooldown(RESEND_SECONDS);

  // A code went out: show the code step and count down before Resend.
  const [prevSent, setPrevSent] = useState(sent);
  if (sent !== prevSent) {
    setPrevSent(sent);
    if (sent.sentTo) {
      setSentTo(sent.sentTo);
      restart();
    }
  }
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  if (checked.done) {
    return (
      <div className="px-5 pt-5">
        <div role="status" className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="check_circle" className="text-[17px]" />
          </span>
          <div>
            <p className="font-extrabold">{t.auth.emailSettings.doneTitle}</p>
            <p className="mt-0.5 text-muted-foreground">
              <Rich text={t.auth.emailSettings.done} parts={{ email: <b className="break-all text-foreground">{checked.done}</b> }} />
            </p>
          </div>
        </div>
        <Link href="/settings" className={buttonVariants({ block: true, className: "mt-3" })}>
          {t.auth.security.backToSettings}
        </Link>
      </div>
    );
  }

  return (
    <div className="px-5 pt-5">
      <div className="flex min-h-[55px] items-center gap-[11px] border-y border-border py-[11px]">
        <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
          <Icon name="mail" className="text-[17px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">{t.auth.emailSettings.current}</span>
          <span className="block break-all font-extrabold leading-snug">{current ?? t.auth.emailSettings.none}</span>
        </span>
      </div>

      {!sentTo ? (
        <form action={send} className="mt-5 flex flex-col gap-3">
          <div>
            <FieldLabel htmlFor="new-email">{t.auth.emailSettings.newEmail}</FieldLabel>
            <Input
              id="new-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t.ph.email}
              value={email}
              onChange={(e) => setEmail(e.target.value.slice(0, 254))}
              required
            />
          </div>

          <FormError message={sent.error} />

          <Button type="submit" block disabled={!valid || sending}>
            {sending ? t.auth.shared.sending : t.auth.emailSettings.send}
          </Button>
        </form>
      ) : (
        <form action={check} className="mt-5">
          <input type="hidden" name="email" value={sentTo} />
          <p className="mb-3 text-muted-foreground">
            <Rich text={t.auth.emailSettings.codeSentTo} parts={{ email: <b className="break-all text-foreground">{sentTo}</b> }} />{" "}
            <button
              type="button"
              onClick={() => setSentTo(undefined)}
              className="inline-flex min-h-11 items-center font-extrabold text-foreground underline underline-offset-2"
            >
              {t.auth.emailSettings.changeEmail}
            </button>
          </p>

          <p id="email-code-label" className="mb-1.5 text-[13px] font-extrabold text-foreground">
            {t.auth.verify.label}
          </p>
          <CodeBoxes
            labelledBy="email-code-label"
            busy={checking}
            resetKey={checked}
            invalid={Boolean(checked.error)}
            autoSubmit
            onChange={setCode}
          />

          <div className="mt-3 flex min-h-11 flex-wrap items-center gap-1.5 text-[13px]">
            <span className="text-muted-foreground">{t.auth.verify.noCode}</span>
            <button
              type="submit"
              formAction={send}
              formNoValidate
              disabled={sending || seconds > 0}
              className="inline-flex min-h-11 items-center font-extrabold text-foreground underline underline-offset-2 disabled:text-muted-foreground disabled:no-underline"
            >
              {sending
                ? t.auth.shared.sending
                : seconds > 0
                  ? fill(t.auth.verify.resendIn, { time: clock(seconds) })
                  : t.auth.verify.resend}
            </button>
          </div>

          <FormError message={checked.error || sent.error} />

          <Button
            type="submit"
            block
            className="mt-4"
            disabled={checking || !complete}
            confirm={{ title: t.ask.email.title, body: t.ask.email.body, confirmLabel: t.auth.emailSettings.confirm }}
          >
            {checking ? t.auth.emailSettings.confirming : t.auth.emailSettings.confirm}
          </Button>
        </form>
      )}
    </div>
  );
}
