"use client";

import { useActionState } from "react";
import { changePassword, type ChangePasswordState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PasswordInput } from "@/components/ui/password-input";
import { useT } from "@/i18n/client";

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

      <form action={action} className="flex flex-col gap-3.5 px-5 pt-5">
        <div>
          <label htmlFor="current-password" className="mb-1.5 block text-xs font-extrabold">
            {t.account.password.current}
          </label>
          <PasswordInput
            id="current-password"
            name="current_password"
            autoComplete="current-password"
            required
          />
        </div>

        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-xs font-extrabold">
            {t.account.password.new}
          </label>
          <PasswordInput
            id="new-password"
            name="new_password"
            autoComplete="new-password"
            minLength={8}
            required
            aria-describedby="new-password-hint"
          />
          <p id="new-password-hint" className="mt-1.5 text-[11px] text-muted-foreground">
            {t.account.password.hint}
          </p>
        </div>

        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-extrabold">
            {t.account.password.confirm}
          </label>
          <PasswordInput
            id="confirm-password"
            name="confirm_password"
            autoComplete="new-password"
            required
          />
        </div>

        {state.error ? (
          <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}

        <Button type="submit" block disabled={pending} className="mt-1.5">
          {pending ? t.account.password.updating : t.account.password.submit}
        </Button>
      </form>
    </div>
  );
}
