import { cn } from "@/lib/utils";

/** Service page outline: full-width photo, title, seller card, about, packages. */
function Bone({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-lg", className)} />;
}

export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="pb-6">
      <span className="sr-only">Loading</span>
      <Bone className="h-[260px] w-full rounded-none sm:h-[300px]" />
      <div className="px-5">
        <Bone className="mt-4 h-8 w-3/4" />
        <Bone className="mt-3 h-4 w-1/2" />
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-border p-3.5">
          <Bone className="h-11 w-11 flex-none rounded-full" />
          <div className="flex-1">
            <Bone className="h-4 w-1/2" />
            <Bone className="mt-2 h-3 w-3/4" />
          </div>
          <Bone className="h-11 w-11 flex-none rounded-full" />
        </div>
        <Bone className="mt-6 h-3 w-28" />
        <Bone className="mt-3 h-4 w-full" />
        <Bone className="mt-2 h-4 w-5/6" />
        <Bone className="mt-6 h-3 w-32" />
        <div className="mt-3 flex flex-col gap-2.5">
          {Array.from({ length: 3 }, (_, i) => (
            <Bone key={i} className="h-[76px] w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
