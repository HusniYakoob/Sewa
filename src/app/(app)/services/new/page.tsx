import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { serviceLimitFor } from "@/lib/pricing";
import { AdWizard } from "./ad-wizard";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

export default async function NewServicePage() {
  const t = await getDictionary();
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();

  const [{ data: categories }, { count }, { data: guides }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, subcategories(id, name, slug, category_id)")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", seller?.id ?? ""),
    supabase.from("price_guides").select("category_id, subcategory_id, low, high"),
  ]);

  const { data: planData } = seller?.plan_id
    ? await supabase.from("plans").select("ad_limit").eq("id", seller.plan_id).maybeSingle()
    : { data: null };

  const limit = planData?.ad_limit ?? serviceLimitFor(false);
  const atLimit = (count ?? 0) >= limit;

  if (atLimit) {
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

  return <AdWizard categories={categories ?? []} guides={guides ?? []} />;
}
