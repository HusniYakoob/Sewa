"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";

/**
 * Page header (Design V2): a "Back" link on its own line, then the page title
 * in the large heading style, with an optional subtitle and one trailing
 * action. The app bar with the logo sits above it (components/nav/top-bar).
 */
export function AppHeader({
  title,
  backHref,
  backLabel,
  subtitle,
  action,
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
  subtitle?: string;
  action?: { href: string; icon: string; label: string };
}) {
  const t = useT();
  return (
    <header className="px-5 pt-4">
      {backHref ? (
        <Link
          href={backHref}
          className="-ml-px mb-1 inline-flex min-h-11 items-center gap-1.5 font-extrabold"
        >
          <Icon name="arrow_back" className="text-[17px]" />
          {backLabel ?? t.common.back}
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[31px] sm:text-[36px]">{title}</h1>
          {subtitle ? <p className="mt-2 text-muted-foreground">{subtitle}</p> : null}
        </div>
        {action ? (
          <Link
            href={action.href}
            aria-label={action.label}
            className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-[9px] bg-surface-muted hover:bg-hover"
          >
            <Icon name={action.icon} className="text-lg" />
          </Link>
        ) : null}
      </div>
    </header>
  );
}
