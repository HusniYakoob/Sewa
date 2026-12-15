"use client";

import { useActionState } from "react";
import Link from "next/link";
import { changePassword, type ChangePasswordState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PasswordInput } from "@/components/ui/password-input";
import { useT } from "@/i18n/client";
import { FieldLabel } from "@/components/ui/input";

export default function ChangePasswordPage() {
  const t = useT();
  const [state, action, pending] = useActionState<ChangePasswordState, FormData>(
    changePassword,
    {},
  );

  return (
    <div>
      <AppHeader
        title={t.account.password.title}
        subtitle={t.account.password.note}
        backHref="/settings"
        backLabel={t.account.settings.title}
      />

      {state.done ? (
        <div className="px-5 pt-5">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-3.5"
          >
            <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface">
              <Icon name="verified_user" className="text-[17px]" />
            </span>
            <p className="text-muted-foreground">
              {t.auth.security.changeDone} {t.auth.security.othersSignedOut}
            </p>
          </div>
          <Link href="/settings" className={buttonVariants({ block: true, className: "mt-3" })}>
            {t.auth.security.backToSettings}
          </Link>
        </div>
      ) : (
        <form action={action} className="flex flex-col gap-3.5 px-5 pt-5">
          <div>
            <FieldLabel htmlFor="current-password">
              {t.account.password.current}
            </FieldLabel>
            <PasswordInput
              id="current-password"
              name="current_password"
              autoComplete="current-password"
              placeholder={t.ph.currentPassword}
              required
            />
          </div>

          <div>
            <FieldLabel htmlFor="new-password">
              {t.account.password.new}
            </FieldLabel>
            <PasswordInput
              id="new-password"
              name="new_password"
              autoComplete="new-password"
              placeholder={t.ph.newPassword}
              minLength={8}
              maxLength={72}
              required
              aria-describedby="new-password-hint"
            />
            <p id="new-password-hint" className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {t.auth.signup.passwordHint}
            </p>
          </div>

          <div>
            <FieldLabel htmlFor="confirm-password">
              {t.account.password.confirm}
            </FieldLabel>
            <PasswordInput
              id="confirm-password"
              name="confirm_password"
              autoComplete="new-password"
              placeholder={t.ph.confirmPassword}
              required
            />
          </div>

          {state.error ? (
            <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
              <Icon name="error" className="text-base" />
              {state.error}
            </p>
          ) : null}

          <Button
            type="submit"
            block
            disabled={pending}
            className="mt-1.5"
            confirm={{
              level: 2,
              title: t.ask.password.title,
              body: t.ask.password.body,
              sureBody: t.ask.password.sure,
              confirmLabel: t.account.password.submit,
            }}
          >
            {pending ? t.account.password.updating : t.account.password.submit}
          </Button>
        </form>
      )}
    </div>
  );
}
