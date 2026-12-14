"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { signUp, type AuthState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { IconInput } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Turnstile } from "@/components/turnstile";
import { AuthShell, AuthHeader, FieldLabel, FormError, Rich } from "@/app/(auth)/parts";
import { HERO_SIGN_UP } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";

export default function SignupPage() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  const [agreed, setAgreed] = useState(false);

  return (
    <AuthShell hero={HERO_SIGN_UP} backHref="/welcome">
      <AuthHeader title={t.auth.signup.title} subtitle={t.auth.signup.intro} />

      <form action={action} className="flex flex-col px-5 pt-5">
        <div className="flex flex-col gap-3">
          <div>
            <FieldLabel htmlFor="signup-name">{t.auth.signup.fullName}</FieldLabel>
            <IconInput
              id="signup-name"
              icon="person"
              name="full_name"
              autoComplete="name"
              placeholder={t.auth.signup.namePlaceholder}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="signup-email">{t.auth.shared.email}</FieldLabel>
            <IconInput
              id="signup-email"
              icon="mail"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t.ph.email}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="signup-password">{t.auth.shared.password}</FieldLabel>
            <PasswordInput
              id="signup-password"
              name="password"
              autoComplete="new-password"
              placeholder={t.auth.signup.passwordPlaceholder}
              minLength={8}
              maxLength={72}
              required
              aria-describedby="signup-password-hint"
            />
            <p id="signup-password-hint" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {t.auth.signup.passwordHint}
            </p>
          </div>
        </div>

        <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-5 w-5 flex-none rounded-md border-border accent-control"
          />
          <span className="text-xs leading-relaxed text-muted-foreground">
            <Rich
              text={t.auth.signup.agree}
              parts={{
                terms: (
                  <a href="/terms" target="_blank" rel="noopener" className="font-extrabold text-foreground underline">
                    {t.auth.shared.terms}
                  </a>
                ),
                privacy: (
                  <a href="/privacy" target="_blank" rel="noopener" className="font-extrabold text-foreground underline">
                    {t.auth.shared.privacy}
                  </a>
                ),
              }}
            />
          </span>
        </label>

        <Turnstile resetKey={state} className="mt-2" />

        <div className="mt-2">
          <FormError message={state.error} />
        </div>

        <Button type="submit" block disabled={pending || !agreed} className="mt-3">
          {pending ? t.auth.signup.creating : t.auth.signup.create}
        </Button>
        <p className="mt-5 text-center text-muted-foreground">
          {t.auth.signup.haveAccount}{" "}
          <Link href="/login" className="font-extrabold text-foreground underline underline-offset-2">
            {t.auth.shared.signIn}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
