import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { getCurrentProfile } from "@/lib/auth";
import { getDictionary } from "@/i18n/server";
import { PhoneForm } from "./phone-form";

/** Settings, Phone Number: add or change the mobile number on this account. */
export default async function PhoneSettingsPage() {
  const [profile, t] = await Promise.all([getCurrentProfile(), getDictionary()]);
  if (!profile) redirect("/welcome");

  return (
    <div>
      <AppHeader
        title={t.auth.phoneSettings.title}
        subtitle={t.auth.phoneSettings.intro}
        backHref="/settings"
        backLabel={t.account.settings.title}
      />
      <PhoneForm current={profile.phone ?? null} verified={Boolean(profile.phone_verified)} />
    </div>
  );
}
