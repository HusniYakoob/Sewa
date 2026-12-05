import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

export interface SellerBalance {
  held: number; // earned but inside the 72-hour hold, or under an open dispute
  available: number; // cleared and not yet in a payout
}

/**
 * A seller's balance, from the same database function the payout runs use
 * (public.seller_balances), so the app and the console always agree.
 * The first argument is kept for existing callers.
 */
export async function getSellerBalance(
  _supabase: SupabaseClient,
  sellerId: string,
): Promise<SellerBalance> {
  if (!sellerId) return { held: 0, available: 0 };
  const { data } = await createAdminClient().rpc("seller_balances");
  const row = ((data ?? []) as { seller_id: string; held: number; available: number }[]).find(
    (r) => r.seller_id === sellerId,
  );
  return { held: Number(row?.held ?? 0), available: Number(row?.available ?? 0) };
}
