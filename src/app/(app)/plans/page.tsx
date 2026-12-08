import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatLKR } from "@/lib/pricing";
import { purchasePlan } from "./actions";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

export default async function PlansPage() {
  const t = await getDictionary();
  const p = t.seller.plans;
  const FEATURES: Record<string, string[]> = {
    starter: [p.ads3, p.placementStandard, p.supportEmail],
    pro: [p.ads10, p.placementHigher, p.commissionLower, p.supportPriority],
    business: [p.ads30, p.placementTop, p.commissionLowest, p.supportPriority],
  };
  const seller = await getCurrentSellerProfile();
  if (!seller) redirect("/become-seller");

  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("id, key, name, price_lkr, commission_rate").order("sort_order");
  const plans = data ?? [];

  return (
    <div className="pb-24">
      <AppHeader title={p.title} subtitle={p.intro} backHref="/account" backLabel={t.nav.account} />

      <div className="px-5 pt-4">
        <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-3 lg:gap-4">
          {plans.map((plan) => {
            const isCurrent = plan.id === seller.plan_id;
            const totalFee = Number(plan.commission_rate);
            return (
              <section
                key={plan.id}
                className={cn(
                  "rounded-xl border p-3.5 lg:p-5",
                  isCurrent ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[19px] capitalize">{plan.name}</h2>
                  {plan.key === "pro" ? (
                    <Badge variant={isCurrent ? "neutral" : "brand"}>
                      <Icon name="star" /> {p.mostPopular}
                    </Badge>
                  ) : null}
                  {isCurrent ? (
                    <Badge variant="solid" className="ml-auto">
                      <Icon name="check" /> {p.currentPlan}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-[22px] font-extrabold tracking-tight">
                  {plan.price_lkr > 0 ? fill(p.perMonth, { price: formatLKR(plan.price_lkr) }) : p.free}
                </p>
                <p className={cn("mt-0.5 text-xs font-bold", isCurrent ? "" : "text-muted-foreground")}>
                  {fill(p.commission, { rate: (totalFee * 100).toFixed(1) })}
                </p>
                <ul className="mt-3 flex flex-col gap-1.5">
                  {(FEATURES[plan.key] ?? []).map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[13px] leading-snug">
                      <Icon name="check_circle" className={cn("mt-px text-[15px]", isCurrent ? "" : "text-success")} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {!isCurrent ? (
                  <form action={purchasePlan} className="mt-3.5">
                    <input type="hidden" name="plan_id" value={plan.id} />
                    <Button type="submit" variant={plan.key === "pro" ? "primary" : "outline"} className="capitalize">
                      {fill(p.choosePlan, { plan: plan.name })}
                    </Button>
                  </form>
                ) : null}
              </section>
            );
          })}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{p.footer}</p>
      </div>
    </div>
  );
}
