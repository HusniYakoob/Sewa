import { getDictionary } from "@/i18n/server";

/** A chat while it loads: header, booking card, a few bubbles, the message box. */
function Bone({ className }: { className: string }) {
  return <span aria-hidden className={`skeleton block ${className}`} />;
}

export default async function Loading() {
  const t = await getDictionary();
  return (
    <div role="status" aria-live="polite" className="px-5 pb-6 pt-4">
      <span className="sr-only">{t.account.chats.loading}</span>
      <div className="flex items-center gap-3">
        <Bone className="h-11 w-11 flex-none rounded-full lg:hidden" />
        <Bone className="h-11 w-11 flex-none rounded-full" />
        <Bone className="h-5 flex-1 rounded-lg" />
        <Bone className="h-11 w-11 flex-none rounded-full" />
      </div>
      <Bone className="mt-3 h-14 w-full rounded-xl" />
      <div className="mt-6 flex flex-col gap-3">
        <Bone className="h-10 w-3/5 rounded-2xl" />
        <Bone className="ml-auto h-14 w-2/3 rounded-2xl" />
        <Bone className="h-10 w-1/2 rounded-2xl" />
      </div>
      <div className="mt-10 flex items-center gap-2">
        <Bone className="h-11 w-11 flex-none rounded-full" />
        <Bone className="h-11 flex-1 rounded-full" />
        <Bone className="h-11 w-11 flex-none rounded-full" />
      </div>
    </div>
  );
}
