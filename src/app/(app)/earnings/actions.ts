"use server";

import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, TOO_MANY } from "@/lib/server/rate-limit";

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
  const name = String(formData.get("bank_account_name") ?? "").trim();
  const number = String(formData.get("bank_account_number") ?? "").replace(/[\s-]/g, "");
  const bank = String(formData.get("bank_name") ?? "").trim();
  const branch = String(formData.get("bank_branch") ?? "").trim();

  if (!name || !number || !bank) return { error: "Account name, number and bank are required." };
  if (name.length > 120 || bank.length > 80 || branch.length > 80) {
    return { error: "Please shorten the details." };
  }
  if (!/^\d{6,20}$/.test(number)) return { error: "Enter the account number using digits only." };

  const seller = await getCurrentSellerProfile();
  if (!seller) return { error: "Seller profile not found." };
  if (!(await allow(`bank:${seller.id}`, 5, 86400))) return { error: TOO_MANY };

  const { error } = await createAdminClient().from("seller_payout_accounts").upsert(
    {
      seller_id: seller.id,
      account_name: name,
      account_number: number,
      bank_name: bank,
      branch: branch || null,
    },
    { onConflict: "seller_id" },
  );
  if (error) return { error: "Your bank details could not be saved. Please try again." };
  redirect("/earnings");
}
