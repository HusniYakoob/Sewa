import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const STATE_ICONS = {
  search: "search",
  saved: "favorite",
  bookings: "event",
  messages: "chat",
  notifications: "notifications",
  listings: "briefcase",
  earnings: "account_balance_wallet",
  marketplace: "storefront",
  providers: "group",
  photos: "photo_camera",
  reviews: "star",
  activity: "receipt_long",
  cancel: "cancel",
  report: "flag",
  refund: "currency_exchange",
  identity: "badge",
  delete: "delete",
  reschedule: "schedule",
  location: "location_on",
  filters: "tune",
  language: "language",
  sort: "swap_vert",
  devices: "monitor",
  error: "error",
  categories: "grid_view",
  packages: "layers",
  words: "menu_book",
} as const;

export type StateArt = keyof typeof STATE_ICONS;

export function StateIcon({ icon, size = 64, className }: {
  icon: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("state-icon inline-flex shrink-0 items-center justify-center rounded-[28%]", className)}
      style={{ width: size, height: size }}
    >
      <Icon name={icon} style={{ fontSize: Math.round(size * 0.48) }} />
    </span>
  );
}

export function StateArtwork({ name, size, className }: {
  name: StateArt;
  size?: number;
  className?: string;
}) {
  return <StateIcon icon={STATE_ICONS[name]} size={size} className={className} />;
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
    <div className={cn("flex flex-col items-center gap-2 py-4 text-center text-sm text-muted-foreground", className)}>
      <StateArtwork name={artwork} size={size} />
      {children}
    </div>
  );
}
