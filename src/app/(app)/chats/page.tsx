import { StateArtwork } from "@/components/ui/state-artwork";
import { AppHeader } from "@/components/nav/app-header";
import { EmptyState } from "@/components/ui/empty-state";
import { getDictionary } from "@/i18n/server";
import { ChatList } from "./chat-list";
import { loadChatRows } from "./rows";
import { SafetyNote } from "./safety-note";

export default async function ChatsPage() {
  const [t, rows] = await Promise.all([getDictionary(), loadChatRows()]);

  return (
    <>
      {/* Phones and tablets: the list is this page. */}
      <div className="lg:hidden">
        <AppHeader title={t.account.chats.title} />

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
        <StateArtwork name="messages" size={96} />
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
