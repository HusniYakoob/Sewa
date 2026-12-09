"use client";

import { useActionState } from "react";
import { requestPasswordReset, type AuthState } from "@/app/(auth)/actions";
import { AuthShell, AuthHeader, FieldLabel, FormError } from "@/app/(auth)/parts";
import { HERO_EMAIL } from "@/app/(auth)/heroes";
import { Button } from "@/components/ui/button";
import { IconInput } from "@/components/ui/input";
import { Turnstile } from "@/components/turnstile";
import { useT } from "@/i18n/client";

export default function ForgotPasswordPage() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(
    requestPasswordReset,
    {},
  );

  return (
    <AuthShell hero={HERO_EMAIL} backHref="/login">
      <AuthHeader title={t.auth.shared.forgotPassword} subtitle={t.auth.forgot.intro} />

      <form action={action} className="flex flex-col gap-3 px-5 pt-5">
        <div>
          <FieldLabel htmlFor="forgot-email">{t.auth.shared.email}</FieldLabel>
          <IconInput
            id="forgot-email"
            icon="mail"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t.ph.email}
            required
          />
        </div>

        <Turnstile resetKey={state} />

        <FormError message={state.error} />

        <Button type="submit" block disabled={pending} className="mt-1.5">
          {pending ? t.auth.shared.sending : t.auth.forgot.send}
        </Button>
      </form>
    </AuthShell>
  );
}
