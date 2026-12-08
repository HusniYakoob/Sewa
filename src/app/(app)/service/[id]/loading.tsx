import { cn } from "@/lib/utils";

/**
 * Service page outline: full-width photo, title, seller card, about, packages.
 * On a computer: the photo and details on the left, the booking card on the right.
 */
function Bone({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-lg", className)} />;
}

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-12 lg:px-5 lg:pt-8"
    >
      <span className="sr-only">Loading</span>
      <div className="min-w-0">
        <Bone className="h-[260px] w-full rounded-none sm:h-[300px] lg:h-[480px] lg:rounded-xl" />
        <div className="px-5 lg:px-0">
          <Bone className="mt-4 h-8 w-3/4 lg:mt-7 lg:h-11" />
          <Bone className="mt-3 h-4 w-1/2" />
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-border p-3.5 lg:mt-6 lg:max-w-[560px]">
            <Bone className="h-11 w-11 flex-none rounded-full" />
            <div className="flex-1">
              <Bone className="h-4 w-1/2" />
              <Bone className="mt-2 h-3 w-3/4" />
            </div>
            <Bone className="h-11 w-11 flex-none rounded-full" />
          </div>
          <Bone className="mt-6 h-3 w-28 lg:mt-10" />
          <Bone className="mt-3 h-4 w-full" />
          <Bone className="mt-2 h-4 w-5/6" />
          <Bone className="mt-6 h-3 w-32 lg:hidden" />
          <div className="mt-3 flex flex-col gap-2.5 lg:hidden">
            {Array.from({ length: 3 }, (_, i) => (
              <Bone key={i} className="h-[76px] w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
      <div className="hidden rounded-xl border border-border p-5 lg:block">
        <Bone className="h-6 w-2/3" />
        <div className="mt-4 flex flex-col gap-2.5">
          {Array.from({ length: 3 }, (_, i) => (
            <Bone key={i} className="h-[76px] w-full rounded-xl" />
          ))}
        </div>
        <Bone className="mt-5 h-8 w-1/2" />
        <Bone className="mt-4 h-14 w-full rounded-xl" />
      </div>
    </div>
  );
}
