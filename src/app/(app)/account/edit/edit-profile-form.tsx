"use client";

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
  email,
  avatarUrl,
}: {
  fullName: string;
  phone: string;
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
          <div>
            <FieldLabel htmlFor="edit-phone">
              {t.account.edit.phone}
            </FieldLabel>
            <Input
              id="edit-phone"
              type="tel"
              defaultValue={phone}
              disabled
              aria-describedby="edit-phone-note"
            />
            <p id="edit-phone-note" className="mt-1.5 text-xs text-muted-foreground">
              {t.account.edit.phoneNote}
            </p>
          </div>
          <div>
            <FieldLabel htmlFor="edit-email">
              {t.account.edit.email}
            </FieldLabel>
            <Input
              id="edit-email"
              name="email"
              type="email"
              defaultValue={email}
              autoComplete="email"
              placeholder={t.ph.email}
            />
          </div>
        </div>

        {state.error ? (
          <p role="alert" className="mt-3 flex items-center gap-1.5 text-sm text-danger">
            <Icon name="error" className="text-base" />
            {state.error}
          </p>
        ) : null}

        <Button type="submit" block disabled={pending} className="mt-5">
          {pending ? t.account.edit.saving : t.account.edit.save}
        </Button>
      </form>
    </div>
  );
}
