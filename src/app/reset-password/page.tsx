"use client";

import { useActionState, useMemo, useState } from "react";
import { updatePassword, type AuthState } from "@/app/(auth)/actions";
import { AuthShell, AuthHeader, FieldLabel, FormError } from "@/app/(auth)/parts";
import { HERO_PASSWORD } from "@/app/(auth)/heroes";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PasswordInput } from "@/components/ui/password-input";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

function strengthOf(password: string) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[0-9]/.test(password) || /[^A-Za-z0-9]/.test(password)) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (password.length >= 12) score++;
  return score;
}

export default function ResetPasswordPage() {
  const t = useT();
  const [state, action, pending] = useActionState<AuthState, FormData>(
    updatePassword,
    {},
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const score = useMemo(() => strengthOf(password), [password]);
  const label = [
    t.auth.reset.strengthShort,
    t.auth.reset.strengthWeak,
    t.auth.reset.strengthFair,
    t.auth.reset.strengthStrong,
    t.auth.reset.strengthStrong,
  ][score];
  const color = score >= 3 ? "bg-success" : score === 2 ? "bg-warning" : "bg-danger";
  const hasMinLength = password.length >= 8;
  const hasLetterAndNumber = /\p{L}/u.test(password) && /\p{N}/u.test(password);
  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <AuthShell hero={HERO_PASSWORD}>
      <AuthHeader title={t.auth.reset.title} subtitle={t.auth.reset.intro} />

      <form action={action} className="flex flex-col px-5 pt-5">
        <div>
          <FieldLabel htmlFor="reset-password">{t.auth.reset.newPassword}</FieldLabel>
          <PasswordInput
            id="reset-password"
            name="password"
            autoComplete="new-password"
            placeholder={t.ph.newPassword}
            required
            minLength={8}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {password ? (
          <>
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={cn("h-[5px] flex-1 rounded-full", i < score ? color : "bg-surface-muted")}
                />
              ))}
            </div>
            <p
              aria-live="polite"
              className={cn(
                "mt-1 text-[11px] font-extrabold",
                score >= 3 ? "text-success" : score === 2 ? "text-warning" : "text-danger",
              )}
            >
              {label}
            </p>
          </>
        ) : null}

        <div className="mt-3">
          <FieldLabel htmlFor="reset-confirm">{t.auth.reset.confirm}</FieldLabel>
          <PasswordInput
            id="reset-confirm"
            name="confirm_password"
            autoComplete="new-password"
            placeholder={t.ph.confirmPassword}
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={mismatch || undefined}
          />
          {mismatch ? (
            <p role="alert" className="mt-1.5 text-xs font-bold text-danger">{t.auth.errors.passwordMismatch}</p>
          ) : null}
        </div>

        <ul className="mt-3 flex flex-col gap-1">
          <li className="flex items-center gap-2 text-xs text-muted-foreground">
            <Icon
              name="check_circle"
              className={cn("text-base", hasMinLength ? "text-success" : "text-border-strong")}
            />
            {t.auth.reset.ruleLength}
          </li>
          <li className="flex items-center gap-2 text-xs text-muted-foreground">
            <Icon
              name="check_circle"
              className={cn("text-base", hasLetterAndNumber ? "text-success" : "text-border-strong")}
            />
            {t.auth.reset.ruleLetterNumber}
          </li>
        </ul>

        <div className="mt-3">
          <FormError message={state.error} />
        </div>

        <Button type="submit" block className="mt-3" disabled={pending || mismatch || !hasMinLength || !hasLetterAndNumber}>
          {pending ? t.auth.reset.saving : t.auth.reset.submit}
        </Button>
      </form>
    </AuthShell>
  );
}
