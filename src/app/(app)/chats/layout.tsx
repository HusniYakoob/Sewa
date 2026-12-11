import { StateNote } from "@/components/ui/state-artwork";
import { Suspense } from "react";
import { getDictionary } from "@/i18n/server";
import { ChatList } from "./chat-list";
import { loadChatRows } from "./rows";
import { SafetyNote } from "./safety-note";

/**
 * Chats on a computer: two panes, like a website messenger. The list of
 * conversations stays on the left and the open chat (or a "Select a
 * Conversation" note on /chats) fills the right. On phones and tablets the
 * left pane is hidden and each route is its own screen, as in the app.
 */
export default async function ChatsLayout({ children }: { children: React.ReactNode }) {
  const t = await getDictionary();
  return (
    <div className="lg:mx-5 lg:mt-8 lg:grid lg:h-[calc(100dvh-164px)] lg:min-h-[520px] lg:grid-cols-[360px_minmax(0,1fr)] lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-surface xl:grid-cols-[400px_minmax(0,1fr)]">
      <aside className="hidden min-h-0 flex-col border-r border-border lg:flex">
        <h2 className="px-5 pb-4 pt-5 text-[26px]">{t.account.chats.title}</h2>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {/* Streams in, so an open chat never waits for the list. */}
          <Suspense fallback={<ListBones />}>
            <ChatPane safety={t.account.chats.safety} empty={t.account.chats.empty} />
          </Suspense>
        </div>
      </aside>
      <div className="min-w-0 lg:min-h-0 lg:overflow-y-auto">{children}</div>
    </div>
  );
}

async function ChatPane({ safety, empty }: { safety: string; empty: string }) {
  const rows = await loadChatRows();
  if (rows.length === 0) {
    return (
      <div className="px-2">
        <SafetyNote text={safety} />
        <StateNote artwork="messages"><p>{empty}</p></StateNote>
      </div>
    );
  }
  return (
    <div className="px-2 [&_ul]:-mx-2">
      <ChatList rows={rows} pane safety={<SafetyNote text={safety} />} />
    </div>
  );
}

function ListBones() {
  return (
    <div aria-hidden className="px-2">
      <span className="skeleton block h-[49px] w-full rounded-xl" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 py-3">
          <span className="skeleton block h-[52px] w-[52px] flex-none rounded-full" />
          <span className="flex-1">
            <span className="skeleton block h-4 w-2/5 rounded-lg" />
            <span className="skeleton mt-2 block h-3 w-3/5 rounded-lg" />
          </span>
        </div>
      ))}
    </div>
  );
}
