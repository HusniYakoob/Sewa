import { redirect } from "next/navigation";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { SellerDetailsForm } from "./seller-details-form";
import { getDictionary } from "@/i18n/server";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";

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
        <Link
          href={`/seller/${seller.id}`}
          className="mb-4 flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 text-sm font-extrabold tap hover:border-border-strong active:scale-[.99]"
        >
          <Icon name="visibility" className="text-[18px]" />
          <span className="min-w-0 flex-1">{t.seller.profile.viewPublic}</span>
          <Icon name="chevron_right" className="text-lg text-muted-foreground" />
        </Link>
        <SellerDetailsForm
          description={seller?.description ?? ""}
          serviceAreas={seller?.service_areas ?? []}
        />
      </div>
    </div>
  );
}
