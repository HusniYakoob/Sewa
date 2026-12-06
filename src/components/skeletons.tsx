import { cn } from "@/lib/utils";

/**
 * Loading skeletons shown the moment a page is opened (loading.tsx files),
 * so taps feel instant while the page's data arrives. Shapes follow the real
 * layouts; the shimmer stops when Reduce Motion is on (globals.css).
 */
function Bone({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-lg", className)} />;
}

function Frame({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="px-5 pb-6 pt-4">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Inner page: round back button, big title, then rows. */
export function ListPageSkeleton({ rows = 6, back = true }: { rows?: number; back?: boolean }) {
  return (
    <Frame>
      {back ? <Bone className="mb-3 h-11 w-11 rounded-full" /> : null}
      <Bone className="h-8 w-2/3" />
      <Bone className="mt-3 h-4 w-1/2" />
      <div className="mt-6 flex flex-col">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-border py-3">
            <Bone className="h-10 w-10 flex-none rounded-full" />
            <div className="flex-1">
              <Bone className="h-4 w-3/5" />
              <Bone className="mt-2 h-3 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** Grid of service cards (Home, Browse, Saved, categories). */
export function GridPageSkeleton({ hero = false, back = false }: { hero?: boolean; back?: boolean }) {
  return (
    <Frame>
      {back ? <Bone className="mb-3 h-11 w-11 rounded-full" /> : null}
      <Bone className="h-3 w-24" />
      <Bone className="mt-2 h-8 w-3/4" />
      <Bone className="mt-4 h-12 w-full rounded-full" />
      {hero ? (
        <>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Bone key={i} className="h-14" />
            ))}
          </div>
          <Bone className="mt-4 h-44 w-full rounded-xl" />
        </>
      ) : null}
      <div className="mt-6 grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border">
            <Bone className="h-[114px] rounded-none" />
            <div className="p-2.5">
              <Bone className="h-3 w-3/4" />
              <Bone className="mt-3 h-4 w-full" />
              <Bone className="mt-2 h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** A record page (service, booking, receipt): cover or card, then details. */
export function DetailPageSkeleton({ cover = false }: { cover?: boolean }) {
  return (
    <Frame>
      <Bone className="mb-3 h-11 w-11 rounded-full" />
      {cover ? <Bone className="mb-4 h-52 w-full rounded-xl" /> : null}
      <Bone className="h-8 w-3/4" />
      <Bone className="mt-3 h-4 w-1/2" />
      <div className="mt-5 rounded-xl border border-border p-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex justify-between py-2">
            <Bone className="h-4 w-1/3" />
            <Bone className="h-4 w-1/4" />
          </div>
        ))}
      </div>
      <Bone className="mt-5 h-12 w-full rounded-full" />
    </Frame>
  );
}

/** Seller dashboard and wallet: three tiles, a chart card, rows. */
export function DashboardSkeleton() {
  return (
    <Frame>
      <Bone className="h-3 w-24" />
      <Bone className="mt-2 h-8 w-2/3" />
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        {Array.from({ length: 3 }, (_, i) => (
          <Bone key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Bone className="mt-4 h-48 w-full rounded-xl" />
      <div className="mt-4 flex flex-col gap-3">
        <Bone className="h-14 w-full rounded-xl" />
        <Bone className="h-14 w-full rounded-xl" />
      </div>
    </Frame>
  );
}
