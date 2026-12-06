import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { getDictionary } from "@/i18n/server";
import { cn } from "@/lib/utils";

type ConversationRow = {
  id: string;
  buyer_id: string;
  updated_at: string;
  buyer_last_read_at: string | null;
  seller_last_read_at: string | null;
  buyer: { full_name: string; avatar_url: string | null } | null;
  seller: { profile: { full_name: string; avatar_url: string | null } | null } | null;
};

export default async function ChatsPage() {
  const t = await getDictionary();
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const { data } = await supabase
    .from("conversations")
    .select(
      "id, buyer_id, updated_at, buyer_last_read_at, seller_last_read_at, buyer:profiles(full_name, avatar_url), seller:seller_profiles(profile:profiles(full_name, avatar_url))",
    )
    .order("updated_at", { ascending: false });

  const conversations = (data ?? []) as unknown as ConversationRow[];
  const isBuyer = (c: ConversationRow) => c.buyer_id === profile?.id;

  const withLastMessage = await Promise.all(
    conversations.map(async (c) => {
      const { data: last } = await supabase
        .from("messages")
        .select("body, type, created_at, sender_id")
        .eq("conversation_id", c.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return { ...c, last };
    }),
  );

  return (
    <div>
      <AppHeader
        title={t.account.chats.title}
        subtitle={t.account.chats.intro}
        backHref="/account"
        backLabel={t.nav.account}
      />

      <div className="px-5 pt-4">
        {withLastMessage.length === 0 ? (
          <EmptyState icon="chat_bubble" title={t.account.chats.empty} />
        ) : (
          <ul className="border-t border-border">
            {withLastMessage.map((c) => {
              const buyerSide = isBuyer(c);
              const other = buyerSide ? c.seller?.profile : c.buyer;
              const otherName = other?.full_name;
              const unread = buyerSide
                ? !c.buyer_last_read_at || new Date(c.buyer_last_read_at) < new Date(c.updated_at)
                : !c.seller_last_read_at || new Date(c.seller_last_read_at) < new Date(c.updated_at);
              const previewIcon =
                c.last?.type === "photo" ? "photo_camera" : c.last?.type === "location" ? "location_on" : null;
              const preview =
                c.last?.type === "photo"
                  ? t.account.chats.photo
                  : c.last?.type === "location"
                    ? t.account.chats.location
                    : c.last?.body ?? t.account.chats.sayHello;

              return (
                <li key={c.id}>
                  <Link
                    href={`/chats/${c.id}`}
                    className="flex min-h-[64px] items-center gap-[11px] border-b border-border py-[11px] transition-colors hover:bg-formula"
                  >
                    <Avatar avatarUrl={other?.avatar_url} name={otherName} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold leading-snug">
                        {otherName ?? t.account.chat.otherFallback}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 flex items-center gap-1 text-xs leading-snug",
                          unread ? "font-extrabold text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {previewIcon ? <Icon name={previewIcon} className="text-[13px]" /> : null}
                        <span className="truncate">{preview}</span>
                      </span>
                    </span>
                    {unread ? (
                      <span className="flex flex-none items-center gap-1.5">
                        <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-info" />
                        <span className="sr-only">{t.notify.ui.new}</span>
                      </span>
                    ) : (
                      <Icon name="chevron_right" className="text-[15px]" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
