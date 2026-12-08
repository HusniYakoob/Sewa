"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { isActiveTab, navTabs } from "./bottom-nav";

import type { Dictionary } from "@/i18n/dictionaries";

/** Pages that belong to Services, though they live outside /categories. */
const SERVICE_PAGES = ["/browse", "/service"];

/**
 * The main sections as text links in the computer top bar (the same
 * destinations as the bottom tab bar on phones), the current one marked.
 */
export function TopNavLinks({
  context,
  words,
}: {
  context: "buyer" | "seller";
  words: Dictionary["nav"];
}) {
  const pathname = usePathname();
  // Account lives in the avatar menu on the right, as on most websites.
  const tabs = navTabs(context, words).filter((tab) => tab.href !== "/account");

  return (
    <ul className="flex min-w-0 items-center gap-1">
      {tabs.map((tab) => {
        const active =
          isActiveTab(pathname, tab.href) ||
          (tab.href === "/categories" && SERVICE_PAGES.some((p) => isActiveTab(pathname, p)));
        return (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[15px] font-extrabold tap xl:px-4",
                active
                  ? "bg-surface-muted text-foreground"
                  : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
              )}
            >
              <Icon name={tab.icon} className="text-[19px]" />
              {tab.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
