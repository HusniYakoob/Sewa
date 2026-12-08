import { getCurrentProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { getDictionary } from "@/i18n/server";
import { ChatList } from "./chat-list";
import { loadChatRows } from "./rows";
import { SafetyNote } from "./safety-note";

export default async function ChatsPage() {
  const [t, profile, rows] = await Promise.all([getDictionary(), getCurrentProfile(), loadChatRows()]);

  // Chats is a tab for buyers; sellers reach it from Account, so they get a way back.
  const seller = profile?.active_context === "seller";

  return (
    <>
      {/* Phones and tablets: the list is this page. */}
      <div className="lg:hidden">
        <AppHeader
          title={t.account.chats.title}
          backHref={seller ? "/account" : undefined}
          backLabel={seller ? t.nav.account : undefined}
        />

        <div className="px-5 pt-4">
          {rows.length === 0 ? (
            <>
              <SafetyNote text={t.account.chats.safety} />
              <EmptyState icon="chat_bubble" title={t.account.chats.empty} description={t.account.chats.intro} />
            </>
          ) : (
            <ChatList rows={rows} safety={<SafetyNote text={t.account.chats.safety} />} />
          )}
        </div>
      </div>

      {/* Computer: the list sits on the left (chats/layout), so this pane waits for a choice. */}
      <div className="hidden h-full flex-col items-center justify-center px-10 text-center lg:flex">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-muted">
          <Icon name="chat_bubble" className="text-[28px]" />
        </span>
        <p className="mt-5 text-[22px] font-extrabold tracking-tight">
          {rows.length === 0 ? t.account.chats.empty : t.web.selectChat}
        </p>
        <p className="mt-2 max-w-[360px] text-sm leading-relaxed text-muted-foreground">
          {rows.length === 0 ? t.account.chats.intro : t.web.selectChatBody}
        </p>
      </div>
    </>
  );
}
