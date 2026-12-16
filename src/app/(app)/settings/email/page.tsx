import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCurrentProfile } from "@/lib/auth";
import { getDictionary } from "@/i18n/server";
import { EmailForm } from "./email-form";

/**
 * Settings, Email Address. The sign-in email is locked once an account has
 * one: it can only be changed by Support, after checking who is asking
 * (console, user page, Change Email). An account without one (signed up
 * with a phone number) can add its first email here, with a code.
 */
export default async function EmailSettingsPage() {
  const [profile, t] = await Promise.all([getCurrentProfile(), getDictionary()]);
  if (!profile) redirect("/welcome");
  const w = t.auth.emailSettings;

  if (!profile.email) {
    return (
      <div>
        <AppHeader title={w.title} subtitle={w.introAdd} backHref="/settings" backLabel={t.account.settings.title} />
        <EmailForm current={null} />
      </div>
    );
  }

  return (
    <div>
      <AppHeader title={w.title} backHref="/settings" backLabel={t.account.settings.title} />
      <div className="px-5 pt-5">
        <p className="text-[12px] font-extrabold text-muted-foreground">{w.current}</p>
        <div className="mt-1.5 flex min-h-[52px] items-center gap-3 rounded-xl border border-border bg-surface-muted px-4">
          <span className="min-w-0 flex-1 truncate font-extrabold">{profile.email}</span>
          <Icon name="lock" className="flex-none text-[17px] text-muted-foreground" />
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{w.locked}</p>
        <Link
          href="/help/report?about=email"
          className={buttonVariants({ variant: "outline", block: true, className: "mt-5" })}
        >
          {w.askSupport}
        </Link>
      </div>
    </div>
  );
}
