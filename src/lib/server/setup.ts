import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";

export const SETUP_STEPS = ["photo", "phone", "nic", "bank"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

export const SETUP_LINKS: Record<SetupStep, { href: string; icon: string }> = {
  photo: { href: "/account/edit", icon: "photo_camera" },
  phone: { href: "/settings/phone", icon: "phone_iphone" },
  nic: { href: "/verify-nic", icon: "badge" },
  bank: { href: "/earnings/bank", icon: "account_balance" },
};

/**
 * The setup steps the signed-in seller still has to finish before an ad can
 * go live (the database keeps the same rule), and whether their NIC is with
 * Sewa for checking. Null when the person is not a seller.
 */
export const getSetup = cache(async (): Promise<{ missing: SetupStep[]; nicPending: boolean } | null> => {
  const seller = await getCurrentSellerProfile();
  if (!seller) return null;
  const supabase = await createClient();
  const [{ data: missing }, { data: nic }] = await Promise.all([
    supabase.rpc("seller_setup_missing", { p_seller: seller.id }),
    supabase.from("nic_verifications").select("status").eq("user_id", seller.user_id).maybeSingle(),
  ]);
  const list = ((missing as string[] | null) ?? []).filter((s): s is SetupStep =>
    (SETUP_STEPS as readonly string[]).includes(s),
  );
  return { missing: list, nicPending: (nic as { status?: string } | null)?.status === "pending" };
});
