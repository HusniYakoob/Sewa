"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";

/**
 * Page header, app style: a round back button, then the page title in the
 * large heading style, with an optional subtitle and one round trailing
 * action. On a computer the logo bar sits above it (components/nav/top-bar)
 * and the title is set larger, as a website page heading.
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
    <header className="px-5 pt-4 lg:pt-10">
      {backHref ? (
        <Link
          href={backHref}
          aria-label={backLabel ?? t.common.back}
          className="mb-3 inline-flex h-11 w-11 items-center lg:mb-5 justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95"
        >
          <Icon name="arrow_back" className="text-[20px]" />
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[31px] sm:text-[36px] lg:text-[44px]">{title}</h1>
          {subtitle ? <p className="mt-2 text-muted-foreground lg:max-w-[640px] lg:text-[15px]">{subtitle}</p> : null}
        </div>
        {action ? (
          <Link
            href={action.href}
            aria-label={action.label}
            className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
          >
            <Icon name={action.icon} className="text-lg" />
          </Link>
        ) : null}
      </div>
    </header>
  );
}
