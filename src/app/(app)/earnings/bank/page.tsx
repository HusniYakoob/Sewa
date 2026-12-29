import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { BankForm } from "./bank-form";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDateTime } from "@/i18n/format";
import { isFuture } from "@/lib/utils";
import { bankByName } from "@/lib/banks";

export default async function BankDetailsPage() {
  const t = await getDictionary();
  const locale = await getLocale();
  const b = t.seller.bank;
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const { data: account } = await supabase
    .from("seller_payout_accounts")
    .select("account_name, account_number, bank_name, branch, bank_code, branch_code, hold_until")
    .eq("seller_id", seller?.id ?? "")
    .maybeSingle();
  // The name on the approved NIC: the account must be in the seller's own name.
  const { data: nic } = seller
    ? await supabase
        .from("nic_verifications")
        .select("full_name, status")
        .eq("user_id", seller.user_id)
        .maybeSingle()
    : { data: null };
  const nicName = nic && (nic as { status: string }).status === "approved" ? ((nic as { full_name: string | null }).full_name ?? null) : null;
  // Details saved before the bank list: find the bank by its name.
  const bankCode = (account?.bank_code as string | null) ?? bankByName(account?.bank_name)?.code ?? "";
  // New details wait 48 hours before any payout goes to them.
  const holdUntil = (account?.hold_until as string | null) ?? null;
  const onHold = isFuture(holdUntil);
  return (
    <div className="pb-24">
      <AppHeader
        title={b.title}
        subtitle={b.subtitle}
        backHref="/earnings"
        backLabel={t.seller.earnings.title}
      />
      {onHold ? (
        <div role="note" className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl bg-warning-bg p-3.5 text-sm text-warning">
          <Icon name="schedule" className="mt-px flex-none text-[18px]" />
          <p className="min-w-0">
            <b className="block font-extrabold">{b.holdTitle}</b>
            <span className="mt-0.5 block leading-relaxed">
              {fill(b.holdNote, { date: formatDateTime(holdUntil as string, locale) })}
            </span>
          </p>
        </div>
      ) : account ? (
        <p className="mx-5 mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <Icon name="info" className="mt-px flex-none text-[15px]" />
          {b.changeNote}
        </p>
      ) : null}
      <BankForm
        nicName={nicName}
        defaults={{
          name: account?.account_name ?? "",
          number: account?.account_number ?? "",
          bankCode,
          branchCode: (account?.branch_code as string | null) ?? "",
          branch: account?.branch ?? "",
        }}
      />
    </div>
  );
}
