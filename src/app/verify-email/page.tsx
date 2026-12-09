"use client";

import { Suspense, useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { resendEmailCode, verifyEmailCode, type AuthState } from "@/app/(auth)/actions";
import {
  AuthShell,
  AuthHeader,
  CodeBoxes,
  EMAIL_CODE_LENGTH,
  FormError,
  Rich,
  clock,
  useCode,
  useCooldown,
} from "@/app/(auth)/parts";
import { HERO_CODE } from "@/app/(auth)/heroes";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

const RESEND_SECONDS = 60;

/**
 * The 6-digit email code: confirms a new account after Sign Up
 * (mode=signup), or signs in with a code instead of a password (mode=signin).
 */
function VerifyEmailForm() {
  const t = useT();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const rawMode = params.get("mode");
  const mode = rawMode === "signup" || rawMode === "reset" ? rawMode : "signin";

  const [state, action, pending] = useActionState<AuthState, FormData>(verifyEmailCode, {});
  const [resent, resend, resending] = useActionState<AuthState, FormData>(resendEmailCode, {});
  const [, setCode, complete] = useCode(state, EMAIL_CODE_LENGTH);
  const [seconds, restart] = useCooldown(RESEND_SECONDS);

  // A new code is on its way: count down again before the next resend.
  const [prevResent, setPrevResent] = useState(resent);
  if (resent !== prevResent) {
    setPrevResent(resent);
    if (resent.sent) restart();
  }

  const shownEmail = <b className="break-all text-foreground">{email}</b>;
  const backHref =
    mode === "signup"
      ? "/signup"
      : mode === "reset"
        ? "/forgot-password"
        : `/email-code?email=${encodeURIComponent(email)}`;

  return (
    <AuthShell hero={HERO_CODE} backHref={backHref}>
      <AuthHeader
        title={mode === "reset" ? t.auth.verifyEmail.resetTitle : t.auth.verifyEmail.title}
        subtitle={
          mode === "reset" ? (
            <Rich text={t.auth.verifyEmail.resetSent} parts={{ email: shownEmail }} />
          ) : mode === "signup" ? (
            <>
              <Rich text={t.auth.verifyEmail.signupSent} parts={{ email: shownEmail }} />{" "}
              {t.auth.verifyEmail.signupExisting}
            </>
          ) : (
            <Rich text={t.auth.verifyEmail.signinSent} parts={{ email: shownEmail }} />
          )
        }
      />

      <form action={action} className="px-5 pt-5">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="mode" value={mode} />

        <p id="email-code-label" className="mb-1.5 text-[13px] font-extrabold text-foreground">
          {t.auth.verify.label}
        </p>
        <CodeBoxes
          labelledBy="email-code-label"
          length={EMAIL_CODE_LENGTH}
          busy={pending}
          resetKey={state}
          invalid={Boolean(state.error)}
          autoSubmit
          onChange={setCode}
        />

        <p className="mt-2 flex items-start gap-1.5 text-[11px] font-bold text-muted-foreground">
          <Icon name="mark_email_read" className="mt-px text-sm" />
          {t.auth.verifyEmail.spam}
        </p>

        <div className="mt-3 flex min-h-11 flex-wrap items-center gap-1.5 text-[13px]">
          <span className="text-muted-foreground">{t.auth.verify.noCode}</span>
          <button
            type="submit"
            formAction={resend}
            formNoValidate
            disabled={resending || seconds > 0}
            className="inline-flex min-h-11 items-center font-extrabold text-foreground underline underline-offset-2 disabled:text-muted-foreground disabled:no-underline"
          >
            {resending
              ? t.auth.shared.sending
              : seconds > 0
                ? fill(t.auth.verify.resendIn, { time: clock(seconds) })
                : t.auth.verifyEmail.resend}
          </button>
        </div>

        {resent.sent && !state.error ? (
          <p aria-live="polite" className="mb-2 text-xs font-bold text-muted-foreground">
            {t.auth.verifyEmail.resent}
          </p>
        ) : null}
        <FormError message={state.error || resent.error} />

        <Button type="submit" block className="mt-4" disabled={pending || !complete}>
          {pending ? t.auth.verify.verifying : t.auth.verify.verify}
        </Button>
      </form>

      <div className="px-5">
        <Link
          href={mode === "signup" ? "/signup" : mode === "reset" ? "/forgot-password" : "/email-code"}
          className="mt-1 inline-flex min-h-11 items-center font-extrabold underline underline-offset-2"
        >
          {t.auth.verifyEmail.otherEmail}
        </Link>
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailForm />
    </Suspense>
  );
}
