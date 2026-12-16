import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { getDictionary } from "@/i18n/server";
import { AreasForm } from "../areas-form";

export default async function SellerAreasPage() {
  const [seller, t] = await Promise.all([getCurrentSellerProfile(), getDictionary()]);
  if (!seller) redirect("/account");
  return (
    <div className="pb-24">
      <AppHeader title={t.sp.areas.title} subtitle={t.sp.areas.intro} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <div className="px-5 pt-5">
        <AreasForm serviceAreas={seller.service_areas ?? []} />
      </div>
    </div>
  );
}
