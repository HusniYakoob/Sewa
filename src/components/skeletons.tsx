import { cn } from "@/lib/utils";

/**
 * Loading skeletons shown the moment a page is opened (loading.tsx files),
 * so taps feel instant while the page's data arrives. Shapes follow the real
 * layouts (on a computer too: wider grids, the home hero, two columns); the
 * shimmer stops when Reduce Motion is on (globals.css).
 */
function Bone({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-lg", className)} />;
}

function Frame({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="px-5 pb-6 pt-4 lg:pt-10">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** The page header (components/nav/app-header): back button and title in one row, a subtitle below. */
function HeaderBones({ back = true, subtitle = true }: { back?: boolean; subtitle?: boolean }) {
  return (
    <>
      <div className="flex min-h-11 items-center gap-3 lg:gap-4">
        {back ? <Bone className="h-11 w-11 flex-none rounded-full" /> : null}
        <Bone className="h-6 w-1/2 lg:h-9 lg:w-1/3" />
      </div>
      {subtitle ? <Bone className="mt-3 h-3.5 w-2/3 lg:w-1/3" /> : null}
    </>
  );
}

/** Inner page: back button and title in one row, then rows. */
export function ListPageSkeleton({ rows = 6, back = true }: { rows?: number; back?: boolean }) {
  return (
    <Frame>
      <HeaderBones back={back} />
      <div className="mt-6 flex flex-col lg:mt-8">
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

/**
 * Grid of service cards (Home, Browse, Saved, categories). Inner pages: one
 * card per row on a phone, as the real grids; Home keeps its own layout.
 */
export function GridPageSkeleton({ hero = false, back = false }: { hero?: boolean; back?: boolean }) {
  return (
    <Frame>
      {/* Computer home: greeting and search beside the campaign, then a row of categories. */}
      <div className={cn(hero && "lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-12")}>
        {hero ? (
          <div>
            <Bone className="h-3 w-24" />
            <Bone className="mt-2 h-8 w-3/4 lg:mt-3 lg:h-28" />
            <Bone className="mt-4 h-12 w-full rounded-xl lg:mt-7 lg:h-14" />
          </div>
        ) : (
          <div>
            <HeaderBones back={back} />
            <Bone className="mt-[18px] h-12 w-full rounded-xl lg:mt-8 lg:w-[380px]" />
          </div>
        )}
        {hero ? (
          <div className="mt-4 grid grid-cols-4 gap-2 lg:col-span-2 lg:row-start-2 lg:mt-10 lg:grid-cols-8 lg:gap-3">
            {Array.from({ length: 8 }, (_, i) => (
              <Bone key={i} className={cn("h-14 lg:h-24", i >= 4 && "hidden lg:block")} />
            ))}
          </div>
        ) : null}
        {hero ? <Bone className="mt-4 h-44 w-full rounded-xl lg:col-start-2 lg:row-start-1 lg:mt-0 lg:h-[340px]" /> : null}
      </div>
      {hero ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3 lg:mt-12 lg:grid-cols-4 lg:gap-5">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={cn("overflow-hidden rounded-xl border border-border", i >= 2 && "hidden sm:block", i >= 4 && "sm:hidden lg:block")}>
              <Bone className="aspect-video h-auto rounded-none" />
              <div className="p-2.5">
                <Bone className="h-3 w-3/4" />
                <Bone className="mt-3 h-4 w-full" />
                <Bone className="mt-2 h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-[13px] lg:mt-8 lg:grid-cols-4 lg:gap-5">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className={cn("overflow-hidden rounded-xl border border-border", i >= 2 && "hidden sm:block", i >= 4 && "sm:hidden lg:block")}
            >
              <Bone className="aspect-video h-auto rounded-none" />
              <div className="p-3.5 lg:p-3">
                <Bone className="h-5 w-3/4" />
                <Bone className="mt-2 h-3 w-1/3" />
                <div className="mt-3 flex items-center gap-2">
                  <Bone className="h-7 w-7 flex-none rounded-full" />
                  <Bone className="h-3 w-2/5" />
                </div>
                <Bone className="mt-3 h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}
    </Frame>
  );
}

/** A record page (service, booking, receipt): cover or card, then details. */
export function DetailPageSkeleton({ cover = false }: { cover?: boolean }) {
  return (
    <Frame>
      <HeaderBones />
      {cover ? <Bone className="mt-4 h-52 w-full rounded-xl" /> : null}
      <div className="mt-5 rounded-xl border border-border p-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex justify-between py-2">
            <Bone className="h-4 w-1/3" />
            <Bone className="h-4 w-1/4" />
          </div>
        ))}
      </div>
      <Bone className="mt-5 h-12 w-full rounded-xl" />
    </Frame>
  );
}

/** Seller dashboard and wallet: three tiles, a chart card, rows. */
export function DashboardSkeleton({ header = false }: { header?: boolean }) {
  return (
    <Frame>
      {header ? (
        <HeaderBones back={false} />
      ) : (
        <>
          <Bone className="h-3 w-24" />
          <Bone className="mt-2 h-8 w-2/3 lg:h-11 lg:w-1/3" />
        </>
      )}
      <div className="mt-5 grid grid-cols-3 gap-2.5 lg:mt-8 lg:gap-4">
        {Array.from({ length: 3 }, (_, i) => (
          <Bone key={i} className="h-24 rounded-xl lg:h-36" />
        ))}
      </div>
      {/* Computer: the chart beside the stats, then two lists side by side. */}
      <div className="lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-4">
        <Bone className="mt-4 h-48 w-full rounded-xl lg:mt-0 lg:h-[300px]" />
        <div className="hidden grid-cols-2 gap-4 lg:grid">
          {Array.from({ length: 4 }, (_, i) => (
            <Bone key={i} className="h-full min-h-[120px] rounded-xl" />
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-4">
        <Bone className="h-14 w-full rounded-xl lg:h-48" />
        <Bone className="h-14 w-full rounded-xl lg:h-48" />
      </div>
    </Frame>
  );
}
