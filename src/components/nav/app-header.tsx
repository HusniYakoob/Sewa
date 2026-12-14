"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AccountAvatarLink } from "./viewer";

/** The round back button of every inner page (also used by pages with a header of their own). */
export const backButtonClass =
  "inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95";

/** The page title beside the back button: bold, one line, cut with an ellipsis when long. */
export const headerTitleClass =
  "min-w-0 flex-1 truncate py-1 text-[21px] leading-tight sm:text-[22px] lg:text-[34px]";

/**
 * Page header, app style (as in Crossed): one row with the round back button,
 * the page title beside it, vertically centred, and an optional round action
 * on the right. A subtitle, when there is one, sits below the row as small
 * muted text. On a computer the logo bar sits above it (components/nav/top-bar)
 * and the title is set larger, in the same row.
 *
 * Back goes to `backHref`, or runs `onBack` (steps inside one page). `trailing`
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
          <Link href={backHref} aria-label={backLabel ?? t.common.back} className={backButtonClass}>
            <Icon name="arrow_back" className="text-[20px]" />
          </Link>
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
