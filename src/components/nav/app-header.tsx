"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AccountAvatarLink } from "./viewer";
import { BackLink } from "./nav-history";
import { backButtonClass, headerTitleClass } from "./header-classes";

export { backButtonClass, headerTitleClass };

/**
 * Page header, app style (as in Crossed): one row with the round back button,
 * the page title beside it, vertically centred, and an optional round action
 * on the right. A subtitle, when there is one, sits below the row as small
 * muted text. On a computer the logo bar sits above it (components/nav/top-bar)
 * and the title is set larger, in the same row.
 *
 * Back goes to the page you came from (see nav-history), or to `backHref`
 * when there is none in this tab; `onBack` runs steps inside one page. `trailing`
 * takes anything else for the right of the row (a step count, a menu).
 * A page without a back button is a main tab page, so on phones it also
 * shows your photo at the right, which opens Account.
 */
export function AppHeader({
  title,
  backHref,
  backLabel,
  onBack,
  subtitle,
  action,
  trailing,
  className,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  onBack?: () => void;
  subtitle?: React.ReactNode;
  action?: { href: string; icon: string; label: string };
  trailing?: React.ReactNode;
  /** For pages that already pad their column (px-0). */
  className?: string;
}) {
  const t = useT();
  return (
    <header className={cn("px-5 pt-4 lg:pt-10", className)}>
      <div className="flex min-h-11 items-center gap-3 lg:gap-4">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label={backLabel ?? t.common.back} className={backButtonClass}>
            <Icon name="arrow_back" className="text-[20px]" />
          </button>
        ) : backHref ? (
          <BackLink href={backHref} label={backLabel ?? t.common.back} className={backButtonClass}>
            <Icon name="arrow_back" className="text-[20px]" />
          </BackLink>
        ) : null}
        <h1 className={headerTitleClass}>{title}</h1>
        {trailing}
        {action ? (
          <Link href={action.href} aria-label={action.label} className={backButtonClass}>
            <Icon name={action.icon} className="text-lg" />
          </Link>
        ) : null}
        {/* Main tab pages (no back button): your photo opens Account. */}
        {!backHref && !onBack ? <AccountAvatarLink /> : null}
      </div>
      {subtitle ? (
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground lg:mt-3 lg:max-w-[640px] lg:text-[15px]">
          {subtitle}
        </p>
      ) : null}
    </header>
  );
}
