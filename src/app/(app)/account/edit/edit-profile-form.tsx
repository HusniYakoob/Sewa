"use client";

import Link from "next/link";
import { useActionState } from "react";
import { updateProfile, type EditProfileState } from "./actions";
import { AppHeader } from "@/components/nav/app-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input, FieldLabel } from "@/components/ui/input";
import { AvatarUpload } from "@/components/avatar-upload";
import { useT } from "@/i18n/client";

export function EditProfileForm({
  fullName,
  phone,
  phoneVerified = false,
  email,
  avatarUrl,
}: {
  fullName: string;
  phone: string;
  phoneVerified?: boolean;
  email: string;
  avatarUrl: string | null;
}) {
  const t = useT();
  const [state, action, pending] = useActionState<EditProfileState, FormData>(
    updateProfile,
    {},
  );

  return (
    <div>
      <AppHeader
        title={t.account.edit.title}
        subtitle={t.account.edit.intro}
        backHref="/account"
        backLabel={t.nav.account}
      />

      <form action={action} className="px-5 pt-5">
        <AvatarUpload name={fullName} avatarUrl={avatarUrl} />

        <div className="mt-5 flex flex-col gap-3.5">
          <div>
            <FieldLabel htmlFor="edit-full-name">
              {t.account.edit.fullName}
            </FieldLabel>
            <Input
              id="edit-full-name"
              name="full_name"
              defaultValue={fullName}
              autoComplete="name"
              placeholder={t.ph.fullName}
              required
            />
          </div>
        </div>


        {state.error ? (
          <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}

        <Button
          type="submit"
          block
          disabled={pending}
          className="mt-5"
          confirm={{ title: t.ask.saveProfile.title, body: t.ask.saveProfile.body, confirmLabel: t.account.edit.save }}
        >
          {pending ? t.account.edit.saving : t.account.edit.save}
        </Button>
      </form>

      {/* Phone is changed in Settings. The email cannot be changed here once
          added, so it shows as a disabled field. */}
      <section aria-labelledby="edit-contact" className="px-5 pb-8 pt-8">
        <h2 id="edit-contact" className="text-[17px]">
          {t.account.edit.contactTitle}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{t.account.edit.contactNote}</p>

        <div className="mt-3.5 flex flex-col gap-3.5">
          <div>
            <FieldLabel htmlFor="edit-email">{t.account.edit.email}</FieldLabel>
            {email ? (
              <Input id="edit-email" type="email" value={email} disabled readOnly />
            ) : (
              <Link
                href="/settings/email"
                className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border px-4 hover:bg-hover"
              >
                <span className="text-muted-foreground">{t.auth.emailSettings.rowNoteAdd}</span>
                <Icon name="chevron_right" className="flex-none text-[18px] text-muted-foreground" />
              </Link>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="edit-phone-link">{t.account.edit.phone}</FieldLabel>
            <Link
              id="edit-phone-link"
              href="/settings/phone"
              className="flex min-h-12 items-center gap-2.5 rounded-xl border border-border px-4 py-2 hover:bg-hover"
            >
              <span className="min-w-0 flex-1 truncate font-extrabold">{phone || t.auth.phoneSettings.none}</span>
              {phone && phoneVerified ? (
                <span className="inline-flex flex-none items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-extrabold text-success">
                  <Icon name="verified" className="text-[13px]" />
                  {t.auth.phoneSettings.verified}
                </span>
              ) : (
                <span className="flex-none text-[13px] font-extrabold underline underline-offset-2">
                  {phone ? t.auth.phoneSettings.verifyNumber : t.auth.phoneSettings.rowTitle}
                </span>
              )}
              <Icon name="chevron_right" className="flex-none text-[18px] text-muted-foreground" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
