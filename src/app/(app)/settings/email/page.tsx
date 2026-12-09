import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { getCurrentProfile } from "@/lib/auth";
import { getDictionary } from "@/i18n/server";
import { EmailForm } from "./email-form";

/** Settings, Email Address: change the email on this account with a code. */
export default async function EmailSettingsPage() {
  const [profile, t] = await Promise.all([getCurrentProfile(), getDictionary()]);
  if (!profile) redirect("/welcome");

  return (
    <div>
      <AppHeader
        title={t.auth.emailSettings.title}
        subtitle={t.auth.emailSettings.intro}
        backHref="/settings"
        backLabel={t.account.settings.title}
      />
      <EmailForm current={profile.email ?? null} />
    </div>
  );
}
