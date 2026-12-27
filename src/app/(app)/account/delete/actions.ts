"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSellerBalance } from "@/lib/wallet";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

export interface DeleteAccountState {
  error?: string;
}

/**
 * Delete an account, removing exactly what the privacy policy promises:
 * name, photo, phone, email, bio, bank account, NIC record and photos,
 * saved ads, blocks and company memberships. Booking, payment and payout
 * records stay (anonymous) because the law requires them for accounting, and
 * messages stay in the other person's chat under "Deleted account".
 * Not allowed while a job is open or money is still owed to the person.
 */
export async function deleteAccount(
  _prev: DeleteAccountState,
  formData: FormData,
): Promise<DeleteAccountState> {
  const t = await getDictionary();
  if (String(formData.get("confirm") ?? "") !== "DELETE") {
    return { error: fill(t.account.delete.typeError, { word: "DELETE" }) };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };

  const admin = createAdminClient();
  const { data: seller } = await admin.from("seller_profiles").select("id").eq("user_id", user.id).maybeSingle();

  const open = ["pending", "accepted", "arrived", "in_progress", "disputed"];
  const { data: buying } = await admin.from("bookings").select("id").eq("buyer_id", user.id).in("status", open).limit(1);
  const { data: selling } = seller
    ? await admin.from("bookings").select("id").eq("seller_id", seller.id).in("status", open).limit(1)
    : { data: [] };
  if (buying?.length || selling?.length) {
    return { error: t.account.delete.openBookings };
  }
  if (seller) {
    const balance = await getSellerBalance(supabase, seller.id);
    const { data: inRun } = await admin
      .from("payouts")
      .select("id")
      .eq("seller_id", seller.id)
      .in("status", ["pending", "approved", "processing"])
      .limit(1);
    if (balance.held + balance.available > 0 || inRun?.length) {
      return { error: t.account.delete.earningsOwed };
    }
  }

  // Files first, then the rows that point to them.
  const { data: nic } = await admin
    .from("nic_verifications")
    .select("document_url, selfie_url")
    .eq("user_id", user.id)
    .maybeSingle();
  const nicFiles = [nic?.document_url, nic?.selfie_url].filter(Boolean) as string[];
  if (nicFiles.length) await admin.storage.from("nic-documents").remove(nicFiles);
  await admin.storage.from("avatars").remove([`${user.id}/avatar.jpg`]);

  await admin.from("nic_verifications").delete().eq("user_id", user.id);
  await admin.from("saved_services").delete().eq("buyer_id", user.id);
  await admin.from("blocks").delete().or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);
  await admin.from("company_members").delete().eq("user_id", user.id);
  // Sewa Credit is never paid out, so it ends with the account: one entry
  // takes the balance to zero (the ledger stays whole for the money check),
  // and the invite code, reminders and waiting invites go.
  const { data: credit } = await admin.rpc("credit_balance_of", { p_user: user.id });
  if (Number(credit ?? 0) > 0) {
    await admin
      .from("credit_entries")
      .insert({ user_id: user.id, amount: -Number(credit), kind: "admin", note: "Account deleted" });
  }
  await admin.from("referral_codes").delete().eq("user_id", user.id);
  await admin.from("reminders").delete().eq("user_id", user.id);
  await admin
    .from("referrals")
    .update({ status: "expired", decided_at: new Date().toISOString() })
    .eq("status", "waiting")
    .or(`referrer_id.eq.${user.id},friend_id.eq.${user.id}`);
  if (seller) {
    await admin.from("seller_payout_accounts").delete().eq("seller_id", seller.id);
    await admin.from("services").update({ status: "paused" }).eq("seller_id", seller.id);
    await admin
      .from("seller_profiles")
      .update({ description: null, service_areas: [], suspended: true, suspended_reason: "Account deleted" })
      .eq("id", seller.id);
  }
  await admin
    .from("profiles")
    .update({
      full_name: "Deleted account",
      phone: null,
      email: null,
      avatar_url: null,
      bio: null,
      phone_verified: false,
    })
    .eq("id", user.id);

  // Soft delete keeps the user id so old bookings stay consistent; Supabase
  // removes the sign-in details and the person can no longer sign in.
  const { error } = await admin.auth.admin.deleteUser(user.id, true);
  if (error) return { error: t.account.delete.failed };
  await admin.from("audit_logs").insert({
    admin_id: null,
    action: "account_deleted_by_user",
    entity_type: "profile",
    entity_id: user.id,
  });

  await supabase.auth.signOut();
  redirect("/welcome");
}
