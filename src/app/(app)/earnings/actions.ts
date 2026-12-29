"use server";

import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { BANK_WORD } from "./bank-word";
import { bankByCode } from "@/lib/banks";
import { branchName } from "@/lib/banks/branches";

export interface EarningsState {
  error?: string;
  ok?: boolean;
}

/**
 * Save the seller's payout bank account. Bank details live in their own
 * private table (owner and admin only). Any change clears the admin's name
 * check, so payouts pause until the new account is checked against the NIC.
 * Payouts are sent by Sewa on Mondays and Thursdays; sellers do not request them.
 */
export async function updateBankDetails(
  _prev: EarningsState,
  formData: FormData,
): Promise<EarningsState> {
  const t = await getDictionary();
  const b = t.seller.bank;
  const name = String(formData.get("bank_account_name") ?? "").trim();
  const number = String(formData.get("bank_account_number") ?? "").replace(/[\s-]/g, "");
  const bankCode = String(formData.get("bank_code") ?? "").trim();
  const branchCode = String(formData.get("branch_code") ?? "").trim();
  // The bank comes from the Central Bank list; the branch from its list, or
  // typed when it is not listed.
  const bank = bankByCode(bankCode)?.name ?? "";
  const listed = branchCode ? branchName(bankCode, branchCode) : undefined;
  const branch = listed ?? (branchCode ? "" : String(formData.get("bank_branch") ?? "").trim());

  if (!name || !number) return { error: b.errRequired };
  if (!bank) return { error: t.setup.errBank };
  if (!branch) return { error: t.setup.errBranch };
  if (name.length > 120 || branch.length > 80) {
    return { error: b.errTooLong };
  }
  if (!/^\d{6,20}$/.test(number)) return { error: b.errDigits };
  // The confirmation dialog asks for BANK to be typed; check it here too.
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== BANK_WORD) {
    return { error: fill(t.common.confirm.typeLabel, { word: BANK_WORD }) };
  }

  const seller = await getCurrentSellerProfile();
  if (!seller) return { error: t.seller.shared.sellerNotFound };
  if (!(await allow(`bank:${seller.id}`, 5, 86400))) return { error: await tooMany() };

  const { error } = await createAdminClient().from("seller_payout_accounts").upsert(
    {
      seller_id: seller.id,
      account_name: name,
      account_number: number,
      bank_name: bank,
      branch,
      bank_code: bankCode,
      branch_code: listed ? branchCode : null,
    },
    { onConflict: "seller_id" },
  );
  if (error) return { error: b.errSave };
  redirect("/earnings");
}
