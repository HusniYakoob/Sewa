import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { PayForm } from "@/app/(app)/pay/[id]/pay-form";
import { payhereEnv, formatAmount, generateCheckoutHash } from "@/lib/payhere";
import { formatLKR } from "@/lib/pricing";
import { blockedBy } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

export default async function PlanCheckoutPage({
  params,
}: {
  params: Promise<{ purchaseId: string }>;
}) {
  const { purchaseId } = await params;
  const supabase = await createClient();
  const profile = await getCurrentProfile();

  const { data } = await supabase
    .from("plan_purchases")
    .select("id, amount, status, plan:plans(name)")
    .eq("id", purchaseId)
    .maybeSingle();

  if (!data) notFound();
  const purchase = data as unknown as {
    id: string;
    amount: number;
    status: string;
    plan: { name: string } | null;
  };
  if (purchase.status !== "pending") redirect("/account");
  if (await blockedBy("pro_plans")) redirect("/plans?unavailable=1");

  const t = await getDictionary();
  const { merchantId, checkoutUrl, appUrl, configured } = payhereEnv();
  const amount = Number(purchase.amount);
  const orderId = `plan_${purchase.id}`;
  const [firstName, ...rest] = (profile?.full_name || "Seller").split(" ");
  const lastName = rest.join(" ") || firstName;

  const fields: Record<string, string> = {
    merchant_id: merchantId,
    return_url: `${appUrl}/account?plan_paid=1`,
    cancel_url: `${appUrl}/plans?cancelled=1`,
    notify_url: `${appUrl}/api/payments/payhere/webhook`,
    order_id: orderId,
    items: `Sewa ${purchase.plan?.name ?? "Plan"} subscription`,
    currency: "LKR",
    amount: formatAmount(amount),
    first_name: firstName,
    last_name: lastName,
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
    address: "",
    city: "Colombo",
    country: "Sri Lanka",
    hash: generateCheckoutHash(orderId, amount),
  };

  const planName = purchase.plan?.name ?? "";

  return (
    <div className="pb-24">
      <AppHeader
        title={fill(t.seller.plans.upgradeTo, { plan: planName })}
        subtitle={t.seller.plans.checkoutIntro}
        backHref="/plans"
        backLabel={t.seller.plans.title}
      />
      <div className="px-5 pt-4">
        <section className="rounded-xl border border-border bg-surface p-3.5">
          <h3 className="text-[17px]">{fill(t.seller.plans.monthly, { plan: planName })}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{t.seller.plans.monthlyPrice}</p>
          <p className="mt-2 text-[36px] font-extrabold leading-none tracking-tight">{formatLKR(amount)}</p>
        </section>
        <div className="mt-4">
          {configured ? (
            <PayForm checkoutUrl={checkoutUrl} fields={fields} label={fill(t.seller.shared.pay, { amount: formatLKR(amount) })} />
          ) : (
            <p className="flex items-start gap-2 rounded-xl bg-warning-bg p-3.5 text-sm font-bold text-warning">
              <Icon name="info" className="mt-px text-base" />
              {t.seller.shared.paymentsNotSetUp}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
