import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { BankForm } from "./bank-form";

export default async function BankDetailsPage() {
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const { data: account } = await supabase
    .from("seller_payout_accounts")
    .select("account_name, account_number, bank_name, branch")
    .eq("seller_id", seller?.id ?? "")
    .maybeSingle();
  return (
    <div>
      <AppHeader title="Bank Details" backHref="/earnings" />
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
