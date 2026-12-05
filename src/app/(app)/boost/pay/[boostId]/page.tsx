import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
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
      <AppHeader title={t.seller.boost.payTitle} backHref="/services" />
      <div className="px-[22px] pt-2">
        <p className="text-[15px] font-extrabold">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {boost.days === 1
            ? fill(t.seller.boost.boostedForOne, { price: formatLKR(amount) })
            : fill(t.seller.boost.boostedForMany, { days: boost.days, price: formatLKR(amount) })}
        </p>
        <div className="mt-5">
          {configured ? (
            <PayForm checkoutUrl={checkoutUrl} fields={fields} label={fill(t.seller.shared.pay, { amount: formatLKR(amount) })} />
          ) : (
            <p className="text-sm text-muted-foreground">{t.seller.shared.paymentsNotSetUp}</p>
          )}
        </div>
      </div>
    </div>
  );
}
