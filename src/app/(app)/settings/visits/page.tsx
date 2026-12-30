import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { getDictionary } from "@/i18n/server";
import { VisitsForm } from "./visits-form";

/** Settings, Home Visits: who the customer would like to come to their home. */
export default async function VisitsPage() {
  const [me, t] = await Promise.all([getCurrentProfile(), getDictionary()]);
  if (!me) redirect("/welcome");
  const supabase = await createClient();
  const { data } = await supabase.from("customer_prefs").select("provider_gender").eq("user_id", me.id).maybeSingle();
  const g = data?.provider_gender;
  return (
    <div className="pb-24">
      <AppHeader title={t.visits.title} subtitle={t.visits.intro} backHref="/settings" backLabel={t.account.settings.title} />
      <div className="px-5 pt-5">
        <VisitsForm current={g === "women" || g === "men" ? g : "any"} />
      </div>
    </div>
  );
}
