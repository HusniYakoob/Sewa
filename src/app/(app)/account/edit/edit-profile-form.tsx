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
import { cn } from "@/lib/utils";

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

      {/* Phone and email are changed in one place only: Settings. The email
          is locked once added (Support changes it), so it shows a lock. */}
      <section aria-labelledby="edit-contact" className="px-5 pb-8 pt-8">
        <h2 id="edit-contact" className="text-[17px]">
          {t.account.edit.contactTitle}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{t.account.edit.contactNote}</p>
        <div className="mt-2.5 overflow-hidden rounded-xl border border-border">
          <Link
            href="/settings/phone"
            className="flex min-h-[60px] items-center gap-3 border-b border-border px-4 py-2.5 hover:bg-hover"
          >
            <Icon name="call" className="flex-none text-[18px] text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-extrabold text-muted-foreground">{t.account.edit.phone}</span>
              <span className="flex items-center gap-1.5 font-extrabold">
                <span className="truncate">{phone || t.auth.phoneSettings.none}</span>
                {phone ? (
                  <span
                    className={cn(
                      "flex-none rounded-full px-2 py-0.5 text-[10px]",
                      phoneVerified ? "bg-success-bg text-success" : "bg-warning-bg text-warning",
                    )}
                  >
                    {phoneVerified ? t.auth.phoneSettings.verified : t.auth.phoneSettings.notVerified}
                  </span>
                ) : null}
              </span>
              <span className="block text-xs text-muted-foreground">{t.account.edit.phoneManage}</span>
            </span>
            <Icon name="chevron_right" className="flex-none text-[18px] text-muted-foreground" />
          </Link>
          <Link href="/settings/email" className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 hover:bg-hover">
            <Icon name="mail" className="flex-none text-[18px] text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-extrabold text-muted-foreground">{t.account.edit.email}</span>
              <span className="block truncate font-extrabold">{email || t.auth.emailSettings.none}</span>
              <span className="block text-xs text-muted-foreground">
                {email ? t.account.edit.emailLocked : t.auth.emailSettings.rowNoteAdd}
              </span>
            </span>
            <Icon name={email ? "lock" : "chevron_right"} className="flex-none text-[18px] text-muted-foreground" />
          </Link>
        </div>
      </section>
    </div>
  );
}
