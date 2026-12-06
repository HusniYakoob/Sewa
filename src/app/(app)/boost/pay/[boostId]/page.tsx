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

export default async function BoostPayPage({ params }: { params: Promise<{ boostId: string }> }) {
  const { boostId } = await params;
  const supabase = await createClient();
  const profile = await getCurrentProfile();
  // Row-level security returns the boost only to the seller who owns it.
  const { data: boost } = await supabase
    .from("boosts")
    .select("id, days, amount, status, service:services(title)")
    .eq("id", boostId)
    .maybeSingle();
  if (!boost) notFound();
  if (boost.status !== "pending") redirect("/services");
  if ((await blockedBy("boosts")) || (await blockedBy("payments"))) redirect("/services");

  const { merchantId, checkoutUrl, appUrl, configured } = payhereEnv();
  const amount = Number(boost.amount);
  const orderId = `boost_${boost.id}`;
  const [firstName, ...rest] = (profile?.full_name || "Seller").split(" ");
  const fields: Record<string, string> = {
    merchant_id: merchantId,
    return_url: `${appUrl}/services?boosted=1`,
    cancel_url: `${appUrl}/services`,
    notify_url: `${appUrl}/api/payments/payhere/webhook`,
    order_id: orderId,
    items: `Sewa boost, ${boost.days} days`,
    currency: "LKR",
    amount: formatAmount(amount),
    first_name: firstName,
    last_name: rest.join(" ") || firstName,
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
    address: "",
    city: "Colombo",
    country: "Sri Lanka",
    hash: generateCheckoutHash(orderId, amount),
  };
  const t = await getDictionary();
  const title = (boost.service as unknown as { title: string } | null)?.title ?? t.seller.boost.yourAd;

  return (
    <div className="pb-24">
      <AppHeader
        title={t.seller.boost.payTitle}
        subtitle={title}
        backHref="/services"
        backLabel={t.seller.services.title}
      />
      <div className="px-5 pt-4">
        <section className="rounded-xl border border-border bg-surface p-3.5">
          <h3 className="text-[17px]">{t.seller.boost.durationPrice}</h3>
          <p className="mt-1 text-xs font-bold text-muted-foreground">
            {boost.days === 1
              ? fill(t.seller.boost.boostedForOne, { price: formatLKR(amount) })
              : fill(t.seller.boost.boostedForMany, { days: boost.days, price: formatLKR(amount) })}
          </p>
          <p className="mt-3 text-[36px] font-extrabold leading-none tracking-tight">{formatLKR(amount)}</p>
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
