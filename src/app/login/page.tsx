"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn, type AuthState } from "@/app/(auth)/actions";
import {
  AuthShell,
  AuthHeader,
  FieldLabel,
  FormError,
  AuthDivider,
  AgreeLine,
} from "@/app/(auth)/parts";
import { HERO_SIGN_IN } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";
import { GoogleSignIn } from "@/components/google-sign-in";
import { Icon } from "@/components/ui/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { IconInput } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Turnstile } from "@/components/turnstile";

/** A message for ?error= from the Google start or an expired email link. */
function LinkError() {
  const t = useT();
  const error = useSearchParams().get("error");
  if (error === "google") return <FormError message={t.auth.login.googleFailed} />;
  if (error === "link_expired") return <FormError message={t.auth.login.linkExpired} />;
  return null;
}

export default function LoginPage() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});

  return (
    <AuthShell hero={HERO_SIGN_IN} backHref="/welcome">
      <AuthHeader title={t.auth.shared.signIn} subtitle={t.auth.login.intro} />

      <div className="px-5 pt-5">
        <form action={action} className="flex flex-col gap-3">
          <div>
            <FieldLabel htmlFor="login-email">{t.auth.shared.email}</FieldLabel>
            <IconInput
              id="login-email"
              icon="mail"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t.ph.email}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="login-password">{t.auth.shared.password}</FieldLabel>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              placeholder={t.ph.password}
              required
            />
          </div>

          <Turnstile resetKey={state} />

          {state.error ? (
            <FormError message={state.error} />
          ) : (
            <Suspense>
              <LinkError />
            </Suspense>
          )}

          <Button type="submit" block disabled={pending} className="mt-1.5">
            {pending ? t.auth.login.signingIn : t.auth.shared.signIn}
          </Button>
        </form>

        <Link
          href="/forgot-password"
          className="mt-1 inline-flex min-h-11 items-center font-extrabold underline underline-offset-2"
        >
          {t.auth.shared.forgotPassword}
        </Link>

        <AuthDivider />
        <div className="flex flex-col gap-3">
          {/* Google does not allow its sign-in inside apps: hidden in the Sewa apps. */}
          <div className="web-only">
            <GoogleSignIn />
          </div>
          <Link href="/email-code" className={buttonVariants({ variant: "secondary", block: true })}>
            <Icon name="mail" />
            {t.auth.login.emailCode}
          </Link>
          <Link href="/phone" className={buttonVariants({ variant: "secondary", block: true })}>
            <Icon name="call" />
            {t.auth.login.continuePhone}
          </Link>
        </div>

        <p className="mt-5 text-center text-muted-foreground">
          {t.auth.login.noAccount}{" "}
          <Link href="/signup" className="font-extrabold text-foreground underline underline-offset-2">
            {t.auth.shared.signUp}
          </Link>
        </p>
        <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
          <AgreeLine />
        </p>
      </div>
    </AuthShell>
  );
}
