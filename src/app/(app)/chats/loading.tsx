import { getDictionary } from "@/i18n/server";

/**
 * Chats list while it loads: title, search, safety note, then rows with round
 * avatars. On a computer the list pane (chats/layout) has its own outline, so
 * the right pane stays empty.
 */
function Bone({ className }: { className: string }) {
  return <span aria-hidden className={`skeleton block rounded-lg ${className}`} />;
}

export default async function Loading() {
  const t = await getDictionary();
  return (
    <div role="status" aria-live="polite" className="px-5 pb-6 pt-4 lg:hidden">
      <span className="sr-only">{t.account.chats.loading}</span>
      <div className="flex min-h-11 items-center">
        <Bone className="h-6 w-1/3" />
      </div>
      <Bone className="mt-4 h-[49px] w-full rounded-xl" />
      <Bone className="mt-3 h-14 w-full rounded-xl" />
      <div className="mt-1 flex flex-col">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3.5 border-b border-border py-3">
            <Bone className="h-[52px] w-[52px] flex-none rounded-full" />
            <div className="flex-1">
              <Bone className="h-4 w-2/5" />
              <Bone className="mt-2 h-3 w-3/5" />
            </div>
            <Bone className="h-3 w-8 flex-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
