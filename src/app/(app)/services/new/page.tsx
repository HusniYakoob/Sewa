import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { serviceLimitFor } from "@/lib/pricing";
import { AdWizard } from "./ad-wizard";
import { loadWizardData } from "../ad-data";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

export default async function NewServicePage() {
  const t = await getDictionary();
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();

  const [{ count }, { data: planData }, data] = await Promise.all([
    supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", seller?.id ?? "")
      .is("deleted_at", null),
    seller?.plan_id
      ? supabase.from("plans").select("ad_limit").eq("id", seller.plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
    loadWizardData(supabase, seller),
  ]);

  const limit = (planData as { ad_limit?: number } | null)?.ad_limit ?? serviceLimitFor(false);
  if ((count ?? 0) >= limit) {
    return (
      <div className="pb-24">
        <AppHeader title={t.seller.wizard.title} backHref="/services" backLabel={t.seller.services.title} />
        <div className="px-5 pt-2">
          <EmptyState
            icon="block"
            title={fill(t.seller.services.limitTitle, { limit })}
            description={t.seller.services.limitBody}
            action={
              <Link href="/plans" className={buttonVariants({ variant: "primary" })}>
                <Icon name="bolt" /> {t.seller.services.upgradePlan}
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return <AdWizard {...data} />;
}
