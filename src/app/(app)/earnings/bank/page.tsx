import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { BankForm } from "./bank-form";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDateTime } from "@/i18n/format";
import { isFuture } from "@/lib/utils";

export default async function BankDetailsPage() {
  const t = await getDictionary();
  const locale = await getLocale();
  const b = t.seller.bank;
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const { data: account } = await supabase
    .from("seller_payout_accounts")
    .select("account_name, account_number, bank_name, branch, hold_until")
    .eq("seller_id", seller?.id ?? "")
    .maybeSingle();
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
