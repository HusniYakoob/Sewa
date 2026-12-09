"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { requestEmailCode, type AuthState } from "@/app/(auth)/actions";
import { AuthShell, AuthHeader, FieldLabel, FormError } from "@/app/(auth)/parts";
import { HERO_EMAIL } from "@/app/(auth)/heroes";
import { Button } from "@/components/ui/button";
import { IconInput } from "@/components/ui/input";
import { Turnstile } from "@/components/turnstile";
import { useT } from "@/i18n/client";

/** Password-free sign-in, step one: the email to send a 6-digit code to. */
function EmailCodeForm() {
  const t = useT();
  const email = useSearchParams().get("email") ?? "";
  const [state, action, pending] = useActionState<AuthState, FormData>(requestEmailCode, {});

  return (
    <AuthShell hero={HERO_EMAIL} backHref="/login">
      <AuthHeader title={t.auth.emailCode.title} subtitle={t.auth.emailCode.intro} />

      <form action={action} className="flex flex-col gap-3 px-5 pt-5">
        <div>
          <FieldLabel htmlFor="code-email">{t.auth.shared.email}</FieldLabel>
          <IconInput
            id="code-email"
            icon="mail"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={email}
            placeholder={t.ph.email}
            required
          />
        </div>

        <Turnstile resetKey={state} />

        <FormError message={state.error} />

        <Button type="submit" block disabled={pending} className="mt-1.5">
          {pending ? t.auth.shared.sending : t.auth.emailCode.send}
        </Button>
      </form>

      <div className="px-5">
        <Link
          href="/login"
          className="mt-1 inline-flex min-h-11 items-center font-extrabold underline underline-offset-2"
        >
          {t.auth.emailCode.usePassword}
        </Link>
      </div>
    </AuthShell>
  );
}

export default function EmailCodePage() {
  return (
    <Suspense>
      <EmailCodeForm />
    </Suspense>
  );
}
