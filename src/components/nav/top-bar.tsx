import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { NotificationBell } from "@/components/notification-bell";
import { getDictionary } from "@/i18n/server";

/**
 * Logo bar for the web app on wider screens: the Sewa logo, saved services
 * (buyers) and the bell. Hidden on phones, where the app has no logo bar like
 * a native app; Home shows the bell and saved buttons itself there.
 */
export async function TopBar({ context }: { context: "buyer" | "seller" }) {
  const t = await getDictionary();
  return (
    <div className="sticky top-0 z-30 hidden border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:block">
      <div className="mx-auto flex min-h-[60px] w-full max-w-md items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:max-w-xl">
        <Link href="/home" aria-label={t.nav.home} className="flex min-h-11 items-center pl-1">
          <Logo size={27} />
        </Link>
        <div className="flex items-center gap-1.5">
          {context === "buyer" ? (
            <Link
              href="/saved"
              aria-label={t.browse.saved.title}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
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
