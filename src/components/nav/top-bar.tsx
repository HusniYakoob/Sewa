import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { NotificationBell } from "@/components/notification-bell";
import { getDictionary } from "@/i18n/server";

/**
 * App bar (Design V2) on every signed-in screen: the Sewa logo, then saved
 * services (buyers) and the notification bell. Sits above each page's own
 * Back link and title.
 */
export async function TopBar({ context }: { context: "buyer" | "seller" }) {
  const t = await getDictionary();
  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex min-h-[60px] w-full max-w-md items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:max-w-xl">
        <Link href="/home" aria-label={t.nav.home} className="flex min-h-11 items-center pl-1">
          <Logo size={27} />
        </Link>
        <div className="flex items-center gap-1.5">
          {context === "buyer" ? (
            <Link
              href="/saved"
              aria-label={t.browse.saved.title}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[9px] bg-surface-muted hover:bg-hover"
            >
              <Icon name="favorite" className="text-lg" />
            </Link>
          ) : null}
          <NotificationBell size="sm" />
        </div>
      </div>
    </div>
  );
}
