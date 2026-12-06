import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { BankForm } from "./bank-form";
import { getDictionary } from "@/i18n/server";

export default async function BankDetailsPage() {
  const t = await getDictionary();
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const { data: account } = await supabase
    .from("seller_payout_accounts")
    .select("account_name, account_number, bank_name, branch")
    .eq("seller_id", seller?.id ?? "")
    .maybeSingle();
  return (
    <div className="pb-24">
      <AppHeader
        title={t.seller.bank.title}
        subtitle={t.seller.bank.subtitle}
        backHref="/earnings"
        backLabel={t.seller.earnings.title}
      />
      <BankForm
        defaults={{
          name: account?.account_name ?? "",
          number: account?.account_number ?? "",
          bank: account?.bank_name ?? "",
          branch: account?.branch ?? "",
        }}
      />
    </div>
  );
}
