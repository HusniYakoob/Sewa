/* eslint-disable @next/next/no-img-element */
import { artImg } from "@/lib/art-image";
import { cn } from "@/lib/utils";

/** The illustrated empty-state pictures in public/media/empty. */
type Drawn =
  | "search" | "saved" | "bookings" | "messages" | "notifications" | "listings"
  | "earnings" | "marketplace" | "providers" | "photos" | "reviews" | "activity"
  | "cancel" | "report" | "refund" | "identity" | "delete" | "reschedule"
  | "location" | "filters" | "language" | "sort" | "devices" | "error";

/** Names used by screens that have no picture of their own, shown with the nearest one. */
const SAME_AS = { categories: "marketplace", packages: "listings", words: "filters" } as const satisfies Record<string, Drawn>;

export type StateArt = Drawn | keyof typeof SAME_AS;

export function StateArtwork({
  name,
  size = 64,
  className,
}: {
  name: StateArt;
  size?: number;
  className?: string;
}) {
  const file = (SAME_AS as Record<string, Drawn>)[name] ?? name;
  return (
    <img
      {...artImg(`/media/empty/${file}.png`, `${size}px`)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn("shrink-0 object-contain", className)}
    />
  );
}

/** Use inside a card, list or sheet that already supplies its own container. */
export function StateNote({
  artwork,
  children,
  className,
  size,
}: {
  artwork: StateArt;
  size?: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-4 py-4 text-center text-sm text-muted-foreground", className)}>
      <StateArtwork name={artwork} size={size} />
      {children}
    </div>
  );
}
