import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { StateArtwork, type StateArt } from "@/components/ui/state-artwork";

const ILLUSTRATIONS: Readonly<Record<string, StateArt>> = {
  search_off: "search",
  favorite: "saved",
  event_busy: "bookings",
  task_alt: "bookings",
  chat_bubble: "messages",
  notifications: "notifications",
  campaign: "listings",
  payments: "earnings",
  account_balance_wallet: "earnings",
  receipt_long: "activity",
  apartment: "marketplace",
  group: "providers",
  handyman: "providers",
  badge: "identity",
  gavel: "report",
  flag: "report",
  error: "error",
  category: "marketplace",
  briefcase: "listings",
  block: "cancel",
  storefront: "listings",
  delete: "delete",
};

/** Empty state with task-specific artwork, or a symbol when no illustration fits. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  artwork: customArtwork,
  className,
}: {
  icon: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  artwork?: StateArt;
  className?: string;
}) {
  const artwork = customArtwork ?? (Object.hasOwn(ILLUSTRATIONS, icon) ? ILLUSTRATIONS[icon] : undefined);
  return (
    <div className={cn("mx-auto my-3 flex flex-col items-center justify-center gap-3 rounded-xl border border-border px-6 py-8 text-center", className)}>
      {artwork ? (
        <StateArtwork name={artwork} size={96} />
      ) : (
        <span className="flex h-12 w-12 items-center justify-center rounded-[10px] bg-surface-muted">
          <Icon name={icon} className="text-[22px] text-foreground" />
        </span>
      )}
      <div>
        <p className="text-[15px] font-extrabold text-foreground">{title}</p>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
