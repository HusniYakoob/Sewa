import { redirect } from "next/navigation";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { SellerDetailsForm } from "./seller-details-form";
import { getDictionary } from "@/i18n/server";

export default async function SellerProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const seller = await getCurrentSellerProfile();
  if (!seller) redirect("/account");
  const t = await getDictionary();

  return (
    <div className="pb-24">
      <AppHeader
        title={t.seller.profile.title}
        subtitle={t.seller.profile.intro}
        backHref="/account"
        backLabel={t.nav.account}
      />
      <div className="px-5 pt-4">
        <SellerDetailsForm
          description={seller?.description ?? ""}
          serviceAreas={seller?.service_areas ?? []}
        />
      </div>
    </div>
  );
}
