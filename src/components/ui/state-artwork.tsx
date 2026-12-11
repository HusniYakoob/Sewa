/* eslint-disable @next/next/no-img-element */
import { artImg } from "@/lib/art-image";
import { cn } from "@/lib/utils";

export type StateArt =
  | "search" | "saved" | "bookings" | "messages" | "notifications" | "listings"
  | "earnings" | "marketplace" | "providers" | "photos" | "reviews" | "activity"
  | "cancel" | "report" | "refund" | "identity" | "delete" | "reschedule"
  | "location" | "filters" | "language" | "sort" | "devices" | "error";

export function StateArtwork({
  name,
  size = 64,
  className,
}: {
  name: StateArt;
  size?: number;
  className?: string;
}) {
  return (
    <img
      {...artImg(`/media/empty/${name}.png`, `${size}px`)}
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
}: {
  artwork: StateArt;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 py-4 text-center text-sm text-muted-foreground", className)}>
      <StateArtwork name={artwork} />
      {children}
    </div>
  );
}
