"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  sendPhoneChangeCode,
  verifyPhoneChangeCode,
  type PhoneChangeState,
} from "./actions";
import { CodeBoxes, FieldLabel, FormError, Rich, clock, useCode, useCooldown } from "@/app/(auth)/parts";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

const RESEND_SECONDS = 30;

export function PhoneForm({
  current,
  verified,
  doneHref = "/settings",
  doneLabel,
  showCurrent = true,
}: {
  current: string | null;
  verified: boolean;
  /** Where the button under "Number Added" goes (Settings, or Home at the end of onboarding). */
  doneHref?: string;
  doneLabel?: string;
  /** The Current Number row; left out where the account has no number yet. */
  showCurrent?: boolean;
}) {
  const t = useT();
  const [sent, send, sending] = useActionState<PhoneChangeState, FormData>(sendPhoneChangeCode, {});
  const [checked, check, checking] = useActionState<PhoneChangeState, FormData>(verifyPhoneChangeCode, {});
  const [digits, setDigits] = useState("");
  // The number the last code went to; cleared to edit the number again.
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
  const valid = digits.length === 9 && digits[0] === "7";

  if (checked.done) {
    return (
      <div className="px-5 pt-5">
        <div role="status" className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
            <Icon name="check_circle" className="text-[17px]" />
          </span>
          <div>
            <p className="font-extrabold">{t.auth.phoneSettings.doneTitle}</p>
            <p className="mt-0.5 text-muted-foreground">
              <Rich text={t.auth.phoneSettings.done} parts={{ phone: <b className="text-foreground">{checked.done}</b> }} />
            </p>
          </div>
        </div>
        <Link href={doneHref} className={buttonVariants({ block: true, className: "mt-3" })}>
          {doneLabel ?? t.auth.security.backToSettings}
        </Link>
      </div>
    );
  }

  return (
    <div className="px-5 pt-5">
      {showCurrent ? (
        <div className="flex min-h-[55px] items-center gap-[11px] border-y border-border py-[11px]">
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
            <Icon name="call" className="text-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">{t.auth.phoneSettings.current}</span>
            <span className="block font-extrabold leading-snug">{current ?? t.auth.phoneSettings.none}</span>
          </span>
          {current ? (
            <Badge variant={verified ? "success" : "neutral"}>
              {verified ? t.auth.phoneSettings.verified : t.auth.phoneSettings.notVerified}
            </Badge>
          ) : null}
        </div>
      ) : null}

      {!sentTo ? (
        <form action={send} className={showCurrent ? "mt-5 flex flex-col gap-3" : "flex flex-col gap-3"}>
          <div>
            <FieldLabel htmlFor="new-phone">{t.auth.phoneSettings.newNumber}</FieldLabel>
            <div className="flex items-center gap-2">
              <span className="flex min-h-12 items-center rounded-xl border border-border bg-surface-muted px-3 text-sm font-extrabold">
                +94
              </span>
              <Input
                id="new-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="71 234 5678"
                value={digits}
                onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").replace(/^0/, "").slice(0, 9))}
                aria-invalid={digits.length > 0 && digits[0] !== "7" ? true : undefined}
                required
              />
            </div>
            <input type="hidden" name="phone" value={`+94${digits}`} />
          </div>

          <FormError message={sent.error} />

          <Button type="submit" block disabled={!valid || sending}>
            {sending ? t.auth.shared.sending : t.auth.phoneSettings.send}
          </Button>
        </form>
      ) : (
        <form action={check} className={showCurrent ? "mt-5" : undefined}>
          <input type="hidden" name="phone" value={sentTo} />
          <p className="mb-3 text-muted-foreground">
            <Rich text={t.auth.phoneSettings.codeSentTo} parts={{ phone: <b className="text-foreground">{sentTo}</b> }} />{" "}
            <button
              type="button"
              onClick={() => setSentTo(undefined)}
              className="inline-flex min-h-11 items-center font-extrabold text-foreground underline underline-offset-2"
            >
              {t.auth.phoneSettings.changeNumber}
            </button>
          </p>

          <p id="phone-code-label" className="mb-1.5 text-[13px] font-extrabold text-foreground">
            {t.auth.verify.label}
          </p>
          <CodeBoxes
            labelledBy="phone-code-label"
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
            confirm={{ title: t.ask.phone.title, body: t.ask.phone.body, confirmLabel: t.auth.phoneSettings.confirm }}
          >
            {checking ? t.auth.phoneSettings.confirming : t.auth.phoneSettings.confirm}
          </Button>
        </form>
      )}
    </div>
  );
}
