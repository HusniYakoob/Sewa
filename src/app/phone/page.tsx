"use client";

import { useActionState, useState } from "react";
import { sendPhoneCode, type AuthState } from "../(auth)/actions";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Turnstile } from "@/components/turnstile";
import { AuthShell, AuthHeader, FormError } from "../(auth)/parts";
import { HERO_ELECTRICAL } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

export default function PhonePage() {
  const t = useT();
  const [digits, setDigits] = useState("");
  const [state, action, pending] = useActionState<AuthState, FormData>(sendPhoneCode, {});

  const formatted = digits.replace(/(\d{2})(\d{0,3})(\d{0,4})/, (_, a, b, c) =>
    [a, b, c].filter(Boolean).join(" "),
  );
  const isValid = digits.length === 9 && digits[0] === "7";

  function press(key: string) {
    if (key === "") return;
    if (key === "back") {
      setDigits((d) => d.slice(0, -1));
      return;
    }
    setDigits((d) => (d.length < 9 ? d + key : d));
  }

  return (
    <AuthShell hero={HERO_ELECTRICAL} backHref="/login">
      <AuthHeader title={t.auth.phone.title} subtitle={t.auth.phone.intro} />

      <div className="px-5 pt-5">
        <p id="phone-label" className="mb-1 text-xs font-extrabold text-foreground">
          {t.auth.phone.label}
        </p>
        <div
          aria-labelledby="phone-label"
          aria-live="polite"
          className="flex min-h-[46px] items-center gap-3 rounded-lg border border-border bg-surface-muted px-3"
        >
          <span className="text-[15px] font-extrabold">+94</span>
          <span className="h-5 w-px bg-border" />
          <span className="flex flex-1 items-center text-[17px] font-extrabold">
            {formatted || <span className="font-semibold text-muted-foreground">71 234 5678</span>}
            <span className="ml-0.5 h-5 w-0.5 bg-foreground motion-safe:animate-pulse" />
          </span>
        </div>
        {isValid ? (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-success">
            <Icon name="check_circle" className="text-base" />
            {t.auth.phone.valid}
          </p>
        ) : null}

        <div className="mt-3">
          <FormError message={state.error} />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t.auth.phone.haveAccount}</p>
      </div>

      <div className="flex-1" />

      <div className="grid grid-cols-3 gap-2 px-5 pt-6">
        {KEYS.map((k, i) =>
          k === "" ? (
            <div key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => press(k)}
              aria-label={k === "back" ? t.auth.phone.deleteDigit : undefined}
              className="flex h-14 items-center justify-center rounded-xl bg-surface-muted text-[22px] font-extrabold tap hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[.97]"
            >
              {k === "back" ? <Icon name="backspace" className="text-2xl" /> : k}
            </button>
          ),
        )}
      </div>

      <form action={action} className="px-5 pt-4">
        <input type="hidden" name="phone" value={`+94${digits}`} />
        <Turnstile resetKey={state} className="mb-3" />
        <Button type="submit" block disabled={!isValid || pending}>
          {pending ? t.auth.shared.sending : t.auth.phone.sendCode}
          <Icon name="arrow_forward" />
        </Button>
      </form>
    </AuthShell>
  );
}
