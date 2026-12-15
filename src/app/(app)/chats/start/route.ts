import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/server/guards";
import { bookingOpensChat } from "@/lib/chat-rule";

/**
 * Open the chat for a confirmed booking, from either side: find or create
 * the pair's conversation and send them to it. There is no chat before the
 * seller accepts (see lib/chat-rule.ts), so anything else goes back to the
 * booking.
 */
export async function GET(req: Request) {
  const bookingId = new URL(req.url).searchParams.get("booking") ?? "";
  if (!isUuid(bookingId)) return NextResponse.redirect(new URL("/chats", req.url));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/welcome", req.url));

  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("id, buyer_id, seller_id, status, completed_at, seller:seller_profiles(user_id)")
    .eq("id", bookingId)
    .maybeSingle();
  const sellerUserId = (booking?.seller as unknown as { user_id: string } | null)?.user_id;
  if (!booking || (booking.buyer_id !== user.id && sellerUserId !== user.id)) {
    return NextResponse.redirect(new URL("/bookings", req.url));
  }
  if (!bookingOpensChat(booking.status, booking.completed_at)) {
    return NextResponse.redirect(new URL(`/booking/${bookingId}`, req.url));
  }

  const { data: convo } = await admin
    .from("conversations")
    .upsert(
      { buyer_id: booking.buyer_id, seller_id: booking.seller_id, booking_id: booking.id },
      { onConflict: "buyer_id,seller_id" },
    )
    .select("id")
    .single();
  if (!convo) return NextResponse.redirect(new URL(`/booking/${bookingId}`, req.url));
  return NextResponse.redirect(new URL(`/chats/${convo.id}`, req.url));
}
