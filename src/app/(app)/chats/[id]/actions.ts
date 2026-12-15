"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { maskContactDetails } from "@/lib/contact-mask";
import { notifyNewMessage } from "@/lib/server/notify";
import { cleanImage } from "@/lib/server/images";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";
import { textProblem } from "@/lib/server/content-check";
import { chatOpen } from "@/lib/server/chat-access";

export interface MessageState {
  error?: string;
}

async function requireParticipant(supabase: Awaited<ReturnType<typeof createClient>>, conversationId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: convo } = await supabase
    .from("conversations")
    .select("id, buyer_id, seller_id, seller:seller_profiles(user_id)")
    .eq("id", conversationId)
    .maybeSingle();
  if (!convo) return null;

  const sellerUserId = (convo.seller as unknown as { user_id: string } | null)?.user_id ?? null;
  const { data: sellerProfile } = await supabase
    .from("seller_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  const isBuyer = convo.buyer_id === user.id;
  const isSeller = sellerProfile?.id === convo.seller_id;
  if (!isBuyer && !isSeller) return null;

  const otherUserId = isBuyer ? sellerUserId : convo.buyer_id;
  if (otherUserId) {
    const { data: block } = await supabase
      .from("blocks")
      .select("blocker_id")
      .or(`and(blocker_id.eq.${user.id},blocked_id.eq.${otherUserId}),and(blocker_id.eq.${otherUserId},blocked_id.eq.${user.id})`)
      .maybeSingle();
    if (block) return null;
  }

  return {
    userId: user.id,
    isBuyer,
    otherUserId,
    buyerId: convo.buyer_id as string,
    sellerId: convo.seller_id as string,
  };
}

/** True once this buyer and seller have a paid, accepted booking together. */
async function pairHasPaidBooking(buyerId: string, sellerId: string): Promise<boolean> {
  const { data } = await createAdminClient()
    .from("bookings")
    .select("id")
    .eq("buyer_id", buyerId)
    .eq("seller_id", sellerId)
    .in("status", ["accepted", "arrived", "in_progress", "completed", "disputed"])
    .limit(1);
  return Boolean(data?.length);
}

async function senderName(userId: string): Promise<string> {
  const { data } = await createAdminClient().from("profiles").select("full_name").eq("id", userId).maybeSingle();
  return (data as { full_name: string } | null)?.full_name || "Someone";
}

/** Send a text message. Photo/location messages are inserted client-side after upload. */
export async function sendMessage(formData: FormData): Promise<MessageState> {
  const conversationId = String(formData.get("conversation_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const t = await getDictionary();
  if (!conversationId || !body) return { error: t.account.chat.typeMessage };
  if (body.length > 2000) return { error: t.account.chat.tooLong };
  // Rude words are refused; contact details are hidden below instead.
  const bodyProblem = await textProblem([body]);
  if (bodyProblem) return { error: bodyProblem };

  const supabase = await createClient();
  const ctx = await requireParticipant(supabase, conversationId);
  if (!ctx) return { error: t.account.chat.notAllowed };
  if (!(await chatOpen(ctx.buyerId, ctx.sellerId))) return { error: t.account.chat.closed };
  if (!(await allow(`msg:${ctx.userId}`, 30, 60))) return { error: await tooMany() };

  // Phone numbers, emails and chat-app links are hidden until the pair has a
  // paid booking, so deals and payments stay protected on Sewa.
  const text = (await pairHasPaidBooking(ctx.buyerId, ctx.sellerId)) ? body : maskContactDetails(body);
  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: ctx.userId,
    type: "text",
    body: text,
  });
  if (error) return { error: t.common.genericError };

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  revalidatePath(`/chats/${conversationId}`);
  revalidatePath("/chats");
  await notifyNewMessage({
    recipientId: ctx.otherUserId,
    conversationId,
    recipientSide: ctx.isBuyer ? "seller" : "buyer",
    senderName: await senderName(ctx.userId),
  });
  return {};
}

/** Block the other participant in this conversation. Blocking stops both sides from messaging. */
export async function blockOtherParticipant(conversationId: string): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: convo } = await supabase
    .from("conversations")
    .select("buyer_id, seller_id, seller:seller_profiles(user_id)")
    .eq("id", conversationId)
    .maybeSingle();
  if (!convo) return;

  const sellerUserId = (convo.seller as unknown as { user_id: string } | null)?.user_id ?? null;
  const otherUserId = convo.buyer_id === user.id ? sellerUserId : convo.buyer_id;
  if (!otherUserId) return;

  await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: otherUserId });
  revalidatePath(`/chats/${conversationId}`);
  revalidatePath("/chats");
}

/** Mark the thread as read for the current side (buyer or seller). */
export async function markConversationRead(conversationId: string): Promise<void> {
  const supabase = await createClient();
  const ctx = await requireParticipant(supabase, conversationId);
  if (!ctx) return;

  const now = new Date().toISOString();
  await supabase
    .from("conversations")
    .update(ctx.isBuyer ? { buyer_last_read_at: now } : { seller_last_read_at: now })
    .eq("id", conversationId);
}

/**
 * Post a photo in a chat. The server re-encodes it (removing location and
 * camera data) and stores it in the private chat-photos bucket. People see it
 * through /chats/photo/<message id>, which checks they are in the chat.
 */
export async function sendPhotoMessage(formData: FormData): Promise<MessageState> {
  const conversationId = String(formData.get("conversation_id") ?? "");
  const t = await getDictionary();
  if (!conversationId) return { error: t.account.chat.choosePhoto };
  const supabase = await createClient();
  const ctx = await requireParticipant(supabase, conversationId);
  if (!ctx) return { error: t.account.chat.notAllowed };
  if (!(await chatOpen(ctx.buyerId, ctx.sellerId))) return { error: t.account.chat.closed };
  if (!(await allow(`upload:${ctx.userId}`, 30, 3600))) return { error: await tooMany() };

  const img = await cleanImage(formData.get("file"), 1600);
  if (!img.ok) return { error: img.error };

  const admin = createAdminClient();
  const path = `${conversationId}/${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await admin.storage
    .from("chat-photos")
    .upload(path, img.data, { contentType: "image/jpeg" });
  if (upErr) return { error: t.account.chat.photoFailed };

  const { error } = await admin.from("messages").insert({
    conversation_id: conversationId,
    sender_id: ctx.userId,
    type: "photo",
    photo_url: path,
  });
  if (error) return { error: t.account.chat.photoFailed };
  await admin
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
  revalidatePath(`/chats/${conversationId}`);
  await notifyNewMessage({
    recipientId: ctx.otherUserId,
    conversationId,
    recipientSide: ctx.isBuyer ? "seller" : "buyer",
    senderName: await senderName(ctx.userId),
  });
  return {};
}
