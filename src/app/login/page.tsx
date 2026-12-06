"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn, signInWithGoogle, type AuthState } from "@/app/(auth)/actions";
import {
  AuthShell,
  AuthHeader,
  FieldLabel,
  FormError,
  GoogleButton,
  AuthDivider,
  AgreeLine,
} from "@/app/(auth)/parts";
import { HERO_CLEANING } from "@/app/(auth)/heroes";
import { useT } from "@/i18n/client";
import { Icon } from "@/components/ui/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { IconInput } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

export default function LoginPage() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});

  return (
    <AuthShell hero={HERO_CLEANING} backHref="/welcome">
      <AuthHeader title={t.auth.shared.signIn} subtitle={t.auth.login.intro} />

      <div className="px-5 pt-5">
        <form action={action} className="flex flex-col gap-3">
          <div>
            <FieldLabel htmlFor="login-email">{t.auth.shared.email}</FieldLabel>
            <IconInput id="login-email" icon="mail" name="email" type="email" autoComplete="email" required />
          </div>
          <div>
            <FieldLabel htmlFor="login-password">{t.auth.shared.password}</FieldLabel>
            <PasswordInput id="login-password" name="password" autoComplete="current-password" required />
          </div>

          <FormError message={state.error} />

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
          <form action={signInWithGoogle}>
            <GoogleButton>{t.auth.shared.continueGoogle}</GoogleButton>
          </form>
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
