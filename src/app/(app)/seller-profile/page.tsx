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
    <div>
      <AppHeader title={t.seller.profile.title} backHref="/account" />
      <div className="p-4">
        <p className="mb-5 text-sm text-muted-foreground">
          {t.seller.profile.intro}
        </p>
        <SellerDetailsForm
          description={seller?.description ?? ""}
          serviceAreas={seller?.service_areas ?? []}
        />
      </div>
    </div>
  );
}
