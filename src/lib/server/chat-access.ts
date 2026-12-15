import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { CHAT_STATUSES, bookingOpensChat } from "@/lib/chat-rule";

/** True while this buyer and seller have a booking that opens the chat. */
export async function chatOpen(buyerId: string, sellerId: string): Promise<boolean> {
  const { data } = await createAdminClient()
    .from("bookings")
    .select("status, completed_at")
    .eq("buyer_id", buyerId)
    .eq("seller_id", sellerId)
    .in("status", [...CHAT_STATUSES, "completed"]);
  return (data ?? []).some((b) => bookingOpensChat(b.status as string, b.completed_at as string | null));
}
