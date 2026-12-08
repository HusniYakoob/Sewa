import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { NotificationBell } from "@/components/notification-bell";
import { LocationPicker } from "@/components/home/location-picker";
import { getDictionary } from "@/i18n/server";
import type { PlaceOption } from "@/lib/place-names";

/**
 * Phone-only top row on Home, like a native app: your photo (opens Account)
 * and, for buyers, the Location pill beside it on the left; saved services
 * and the bell as round buttons on the right. All of them are 44px tall.
 * On a computer the logo bar shows these instead.
 */
export async function HomeBar({
  name,
  avatarUrl,
  context,
  place = null,
}: {
  name?: string | null;
  avatarUrl?: string | null;
  context: "buyer" | "seller";
  place?: PlaceOption | null;
}) {
  const t = await getDictionary();
  return (
    <div className="mb-5 flex items-center gap-2 sm:hidden">
      <Link href="/account" aria-label={t.nav.account} className="flex-none rounded-full tap active:scale-95">
        <Avatar avatarUrl={avatarUrl} name={name} size="md" className="rounded-full" />
      </Link>
      <div className="min-w-0 flex-1">
        {context === "buyer" ? <LocationPicker place={place} /> : null}
      </div>
      <div className="flex flex-none items-center gap-2">
        {context === "buyer" ? (
          <Link
            href="/saved"
            aria-label={t.browse.saved.title}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted hover:bg-hover tap active:scale-95"
          >
            <Icon name="favorite" className="text-lg" />
          </Link>
        ) : null}
        <NotificationBell />
      </div>
    </div>
  );
}
