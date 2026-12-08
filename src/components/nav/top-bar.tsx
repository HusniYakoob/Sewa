import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { NotificationBell } from "@/components/notification-bell";
import { getDictionary } from "@/i18n/server";
import { AccountMenu } from "./account-menu";
import { TopNavLinks } from "./top-nav-links";

/**
 * Logo bar for the web app on wider screens: the Sewa logo, saved services
 * (buyers) and the bell. Hidden on phones, where the app has no logo bar like
 * a native app; Home shows the bell and saved buttons itself there.
 * On a computer (lg and up) it is the website's full navigation: the main
 * sections as links next to the logo and the account menu on the right, in
 * place of the bottom tab bar.
 */
export async function TopBar({
  context,
  name,
  avatarUrl,
}: {
  context: "buyer" | "seller";
  name?: string | null;
  avatarUrl?: string | null;
}) {
  const t = await getDictionary();
  return (
    <div className="sticky top-0 z-30 hidden border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:block">
      <div className="mx-auto flex min-h-[60px] w-full max-w-md items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:max-w-xl lg:min-h-[68px] lg:max-w-[1280px] lg:gap-6 lg:px-13">
        <div className="flex min-w-0 items-center gap-8">
          <Link href="/home" aria-label={t.nav.home} className="flex min-h-11 flex-none items-center pl-1 lg:pl-0">
            <Logo size={27} />
          </Link>
          <nav className="hidden min-w-0 lg:block">
            <TopNavLinks context={context} words={t.nav} />
          </nav>
        </div>
        <div className="flex flex-none items-center gap-1.5 lg:gap-2">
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
          <div className="hidden lg:ml-1 lg:block">
            <AccountMenu name={name} avatarUrl={avatarUrl} />
          </div>
        </div>
      </div>
    </div>
  );
}
