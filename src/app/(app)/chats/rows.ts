import "server-only";
import { cache } from "react";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDictionary, getLocale } from "@/i18n/server";
import type { ChatRow } from "./chat-list";
import { chatListWhen } from "./when";

type ConversationRow = {
  id: string;
  buyer_id: string;
  updated_at: string;
  buyer_last_read_at: string | null;
  seller_last_read_at: string | null;
  buyer: { full_name: string; avatar_url: string | null } | null;
  seller: {
    nic_verified: boolean | null;
    profile: { full_name: string; avatar_url: string | null } | null;
  } | null;
};

/**
 * The signed-in person's conversations for the chats list: the other person,
 * the last message and how many are unread. Read at most once per request
 * (React cache), so the Chats page and the computer list beside a chat share it.
 */
export const loadChatRows = cache(async (): Promise<ChatRow[]> => {
  const [t, locale, profile] = await Promise.all([getDictionary(), getLocale(), getCurrentProfile()]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("conversations")
    .select(
      "id, buyer_id, updated_at, buyer_last_read_at, seller_last_read_at, buyer:profiles(full_name, avatar_url), seller:seller_profiles(nic_verified, profile:profiles(full_name, avatar_url))",
    )
    .order("updated_at", { ascending: false });

  const conversations = (data ?? []) as unknown as ConversationRow[];
  const myId = profile?.id ?? "";

  return Promise.all(
    conversations.map(async (c) => {
      const buyerSide = c.buyer_id === myId;
      const lastRead = buyerSide ? c.buyer_last_read_at : c.seller_last_read_at;

      // Unread: messages from the other person since I last opened the chat.
      let unreadQuery = supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", c.id)
        .neq("sender_id", myId);
      if (lastRead) unreadQuery = unreadQuery.gt("created_at", lastRead);

      const [{ data: last }, { count }] = await Promise.all([
        supabase
          .from("messages")
          .select("body, type, created_at, sender_id, unsent_at")
          .eq("conversation_id", c.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        unreadQuery,
      ]);

      const other = buyerSide ? c.seller?.profile : c.buyer;
      const preview = last?.unsent_at
        ? t.account.chats.unsent
        : last?.type === "photo"
          ? t.account.chats.photo
          : last?.type === "location"
            ? t.account.chats.location
            : (last?.body ?? t.account.chats.sayHello);

      return {
        id: c.id,
        name: other?.full_name || t.account.chat.otherFallback,
        avatarUrl: other?.avatar_url ?? null,
        verified: buyerSide && Boolean(c.seller?.nic_verified),
        preview,
        previewIcon: last?.unsent_at ? "block" : last?.type === "photo" ? "photo_camera" : last?.type === "location" ? "location_on" : null,
        unread: count ?? 0,
        when: chatListWhen(last?.created_at ?? c.updated_at, locale, t.account.chats.yesterday),
      };
    }),
  );
});
