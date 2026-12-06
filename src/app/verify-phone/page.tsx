"use client";

import { Suspense, useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { verifyPhoneCode, sendPhoneCode, type AuthState } from "../(auth)/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { AuthShell, AuthHeader, FormError, Rich } from "@/app/(auth)/parts";
import { HERO_ELECTRICAL } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

const LEN = 6;

function VerifyPhoneForm() {
  const t = useT();
  const params = useSearchParams();
  const phone = params.get("phone") ?? "";

  const [state, action, pending] = useActionState<AuthState, FormData>(
    verifyPhoneCode,
    {},
  );
  const [, resend, resending] = useActionState<AuthState, FormData>(sendPhoneCode, {});

  const [digits, setDigits] = useState<string[]>(Array(LEN).fill(""));
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const [seconds, setSeconds] = useState(30);
  const [detecting, setDetecting] = useState(true);

  useEffect(() => {
    inputs.current[0]?.focus();
    const timer = setTimeout(() => setDetecting(false), 6000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const code = digits.join("");

  function setDigit(i: number, val: string) {
    const next = [...digits];
    next[i] = val;
    setDigits(next);
  }

  function handleChange(i: number, raw: string) {
    const v = raw.replace(/\D/g, "");
    if (!v) {
      setDigit(i, "");
      return;
    }
    if (v.length > 1) {
      const chars = v.slice(0, LEN - i).split("");
      const next = [...digits];
      chars.forEach((c, k) => (next[i + k] = c));
      setDigits(next);
      inputs.current[Math.min(i + chars.length, LEN - 1)]?.focus();
      return;
    }
    setDigit(i, v);
    setDetecting(false);
    if (i < LEN - 1) inputs.current[i + 1]?.focus();
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      inputs.current[i - 1]?.focus();
      setDigit(i - 1, "");
    }
  }

  return (
    <AuthShell hero={HERO_ELECTRICAL} backHref="/phone">
      <AuthHeader
        title={t.auth.verify.title}
        subtitle={
          <>
            <Rich text={t.auth.verify.sentTo} parts={{ phone: <b className="text-foreground">{phone}</b> }} />{" "}
            <Link href="/phone" className="font-extrabold text-foreground underline underline-offset-2">
              {t.auth.verify.edit}
            </Link>
          </>
        }
      />

      <form action={action} className="px-5 pt-5">
        <input type="hidden" name="phone" value={phone} />
        <input type="hidden" name="token" value={code} />

        <p id="code-label" className="mb-1 text-xs font-extrabold text-foreground">
          {t.auth.verify.label}
        </p>
        <div role="group" aria-labelledby="code-label" className="flex gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el;
              }}
              value={d}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={LEN}
              aria-label={fill(t.auth.verify.digit, { n: i + 1 })}
              className={cn(
                "h-[54px] w-full min-w-0 rounded-lg border text-center text-[22px] font-extrabold text-foreground transition-colors focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                d ? "border-foreground bg-surface" : "border-border bg-surface-muted",
              )}
            />
          ))}
        </div>

        {detecting ? (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
            <Icon name="autorenew" className="text-sm motion-safe:animate-spin" />
            {t.auth.verify.detecting}
          </p>
        ) : null}

        <div className="mt-3 flex min-h-11 flex-wrap items-center gap-1.5 text-[13px]">
          <span className="text-muted-foreground">{t.auth.verify.noCode}</span>
          {seconds > 0 ? (
            <span className="font-extrabold text-muted-foreground">
              {fill(t.auth.verify.resendIn, { seconds: String(seconds).padStart(2, "0") })}
            </span>
          ) : (
            <button
              type="submit"
              formAction={resend}
              disabled={resending}
              className="inline-flex min-h-11 items-center font-extrabold text-foreground underline underline-offset-2 disabled:opacity-50"
            >
              {resending ? t.auth.shared.sending : t.auth.verify.resend}
            </button>
          )}
        </div>

        <FormError message={state.error} />

        <Button type="submit" block className="mt-4" disabled={pending || code.length < LEN}>
          {pending ? t.auth.verify.verifying : t.auth.verify.verify}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function VerifyPhonePage() {
  return (
    <Suspense>
      <VerifyPhoneForm />
    </Suspense>
  );
}
