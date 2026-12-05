import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationToggles } from "./notification-toggles";
import { getDictionary, getLocale } from "@/i18n/server";
import { LOCALE_NAMES } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [locale, t, { data: notif }] = await Promise.all([
    getLocale(),
    getDictionary(),
    supabase.from("notification_settings").select("bookings, messages, promo").maybeSingle(),
  ]);
  return (
    <div>
      <div className="flex items-center gap-3.5 px-[22px] pt-3">
        <Link
          href="/account"
          aria-label={t.common.back}
          className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-border bg-surface"
        >
          <Icon name="arrow_back" />
        </Link>
        <p className="text-[19px] font-extrabold">{t.account.settings.title}</p>
      </div>

      <div className="px-[22px] pb-24 pt-5">
        <p className="mb-2.5 text-[11.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
          {t.account.settings.appearance}
        </p>
        <ThemeToggle />

        <p className="mb-2.5 mt-[22px] text-[11.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
          {t.account.settings.notifications}
        </p>
        <NotificationToggles
          initial={{
            bookings: notif?.bookings ?? true,
            messages: notif?.messages ?? true,
            promo: notif?.promo ?? false,
          }}
        />

        <p className="mb-2.5 mt-[22px] text-[11.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
          {t.account.settings.security}
        </p>
        <Link
          href="/settings/password"
          className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-border bg-surface p-4"
        >
          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-surface-muted">
            <Icon name="lock" className="text-[19px] text-brand-text" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-bold">{t.account.settings.password}</p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">{t.account.settings.passwordNote}</p>
          </div>
          <Icon name="chevron_right" className="text-muted-foreground/40" />
        </Link>

        <p className="mb-2.5 mt-[22px] text-[11.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
          {t.account.settings.language}
        </p>
        <div className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-border bg-surface p-4 opacity-70">
          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-surface-muted">
            <Icon name="language" className="text-[19px] text-brand-text" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-bold">{LOCALE_NAMES[locale]}</p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {t.account.settings.languageNote}
            </p>
          </div>
        </div>

        <p className="mb-2.5 mt-[22px] text-[11.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
          {t.account.settings.dangerZone}
        </p>
        <Link
          href="/account/delete"
          className="flex items-center gap-3.5 rounded-2xl border-[1.5px] border-danger/30 bg-surface p-4"
        >
          <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-danger/10">
            <Icon name="delete_forever" className="text-[19px] text-danger" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-bold text-danger">{t.account.settings.deleteTitle}</p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {t.account.settings.deleteNote}
            </p>
          </div>
          <Icon name="chevron_right" className="text-muted-foreground/40" />
        </Link>
      </div>
    </div>
  );
}
