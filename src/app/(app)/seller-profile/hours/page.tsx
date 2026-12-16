import { redirect } from "next/navigation";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { sellerHours } from "@/lib/server/seller-hours";
import { FULL_WEEK } from "@/lib/service-hours";
import { HoursForm } from "./hours-form";
import { getDictionary } from "@/i18n/server";

export default async function WorkingHoursPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const seller = await getCurrentSellerProfile();
  if (!seller) redirect("/account");
  const [t, hours] = await Promise.all([getDictionary(), sellerHours(seller.id)]);

  return (
    <div className="pb-24">
      <AppHeader
        title={t.seller.hours.title}
        subtitle={t.seller.hours.intro}
        backHref="/seller-profile"
        backLabel={t.sp.hub.title}
      />
      <div className="px-5 pt-4">
        <HoursForm workingHours={hours.workingHours ?? FULL_WEEK} holidays={hours.holidays} />
      </div>
    </div>
  );
}
