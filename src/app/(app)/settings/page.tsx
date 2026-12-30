import Link from "next/link";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationToggles } from "./notification-toggles";
import { getDictionary, getLocale } from "@/i18n/server";
import { LOCALE_NAMES } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [locale, t, { data: notif }, me] = await Promise.all([
    getLocale(),
    getDictionary(),
    supabase.from("notification_settings").select("bookings, messages, promo").maybeSingle(),
    getCurrentProfile(),
  ]);
  const { data: prefs } = me
    ? await supabase.from("customer_prefs").select("provider_gender").eq("user_id", me.id).maybeSingle()
    : { data: null };
  const visitsNote =
    prefs?.provider_gender === "women"
      ? t.visits.rowWomen
      : prefs?.provider_gender === "men"
        ? t.visits.rowMen
        : t.visits.rowAnyone;
  const profile = { phone: me?.phone ?? null, email: me?.email ?? null };
  return (
    <div>
      <AppHeader title={t.account.settings.title} backHref="/account" backLabel={t.nav.account} />

      <div className="px-5 pt-4">
        <div className="border-t border-border">
          <SettingsRow
            href="/settings/language"
            icon="language"
            title={t.account.settings.language}
            note={LOCALE_NAMES[locale]}
          />
          <SettingsRow
            href="/settings/password"
            icon="lock"
            title={t.account.settings.password}
            note={t.account.settings.passwordNote}
          />
          <SettingsRow
            href="/settings/devices"
            icon="smartphone"
            title={t.account.devices.title}
            note={t.account.devices.settingsNote}
          />
          <SettingsRow
            href="/settings/phone"
            icon="call"
            title={t.auth.phoneSettings.rowTitle}
            note={profile.phone ? t.auth.phoneSettings.rowNoteHas : t.auth.phoneSettings.rowNote}
          />
          <SettingsRow
            href="/settings/email"
            icon="mail"
            title={t.auth.emailSettings.rowTitle}
            note={profile.email ? t.auth.emailSettings.rowNoteLocked : t.auth.emailSettings.rowNoteAdd}
          />
          <SettingsRow
            href="/settings/addresses"
            icon="home"
            title={t.booking.jobDay.addressesTitle}
            note={t.booking.jobDay.addressesRowNote}
          />
          {me?.active_context !== "seller" ? (
            <SettingsRow href="/settings/visits" icon="home" title={t.visits.rowTitle} note={visitsNote} />
          ) : null}
          <SettingsRow
            href="/settings/privacy"
            icon="shield"
            title={t.account.privacy.title}
            note={t.account.privacy.rowNote}
          />
          <SettingsRow
            href="/account/delete"
            icon="delete_forever"
            title={t.account.settings.deleteTitle}
            note={t.account.settings.deleteNote}
            danger
          />
        </div>

        <h2 className="mt-7 text-[23px]">{t.account.settings.appearance}</h2>
        <div className="mt-3">
          <ThemeToggle />
        </div>

        <h2 id="notifications" className="mt-7 scroll-mt-24 text-[23px]">{t.account.settings.notifications}</h2>
        <div className="mt-2">
          <NotificationToggles
            initial={{
              bookings: notif?.bookings ?? true,
              messages: notif?.messages ?? true,
              promo: notif?.promo ?? false,
            }}
          />
        </div>
      </div>
    </div>
  );
}

/** A Design V2 list row: icon tile, bold label, muted second line, chevron. */
function SettingsRow({
  href,
  icon,
  title,
  note,
  danger = false,
}: {
  href: string;
  icon: string;
  title: string;
  note: string;
  danger?: boolean;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-[55px] items-center gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula"
    >
      <span
        className={cn(
          "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg",
          danger ? "bg-danger-bg text-danger" : "bg-surface-muted",
        )}
      >
        <Icon name={icon} className="text-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-extrabold leading-snug", danger && "text-danger")}>{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{note}</span>
      </span>
      <Icon name="chevron_right" className="text-[15px]" />
    </Link>
  );
}
