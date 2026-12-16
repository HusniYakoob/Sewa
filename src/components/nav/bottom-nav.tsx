"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import type { Dictionary } from "@/i18n/dictionaries";

export type Tab = { href: string; label: string; icon: string };
type NavWords = Dictionary["nav"];

const buyerTabs = (t: NavWords): Tab[] => [
  { href: "/home", label: t.home, icon: "home" },
  { href: "/categories", label: t.services, icon: "grid_view" },
  { href: "/bookings", label: t.bookings, icon: "event" },
  { href: "/chats", label: t.chat, icon: "chat_bubble" },
];

const sellerTabs = (t: NavWords): Tab[] => [
  { href: "/home", label: t.dashboard, icon: "space_dashboard" },
  { href: "/services", label: t.myAds, icon: "campaign" },
  { href: "/bookings", label: t.jobs, icon: "event" },
  { href: "/chats", label: t.chat, icon: "chat_bubble" },
  { href: "/earnings", label: t.wallet, icon: "account_balance_wallet" },
];

/**
 * The main sections, shared by the bottom tab bar and the computer top bar.
 * Account is not a tab: your photo in each main page's header opens it.
 */
export function navTabs(context: "buyer" | "seller", words: NavWords): Tab[] {
  return context === "seller" ? sellerTabs(words) : buyerTabs(words);
}

/** The current section: its own page or any page under it. */
export function isActiveTab(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * Screens that fill the phone on their own, without the tab bar: an open chat
 * (its message box sits at the bottom instead). Phones and tablets only; a
 * computer has no tab bar anyway.
 */
const NO_DOCK = [/^\/chats\/[^/]+$/];

export function hidesBottomNav(pathname: string): boolean {
  return NO_DOCK.some((r) => r.test(pathname));
}

/**
 * Bottom tab bar, app style: a floating dock with one tab per section, the
 * label right under the icon. The current tab is a filled ink pill around
 * both icon and label (wider than tall, round ends), set in from the dock's
 * edge by the same space on every side so it sits evenly. Tabs follow the
 * Buying and Selling switch. Phones and tablets only: on a computer the top
 * bar carries the sections.
 */
export function BottomNav({
  context,
  words,
}: {
  context: "buyer" | "seller";
  words: NavWords;
}) {
  const pathname = usePathname();
  if (hidesBottomNav(pathname)) return null;
  const tabs = navTabs(context, words);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
      <ul className="mx-auto grid max-w-[460px] auto-cols-fr grid-flow-col gap-1 rounded-full border border-border/70 bg-dock-glass p-1.5 shadow-float backdrop-blur-[40px] backdrop-saturate-[1.8]">
        {tabs.map((tab, i) => {
          const active = isActiveTab(pathname, tab.href);
          return (
            <Fragment key={tab.href}>
              {context === "buyer" && i === 2 ? (
                <PostTaskTab pathname={pathname} words={words} />
              ) : null}
              <li className="flex min-w-0">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[50px] w-full min-w-0 flex-col items-center justify-center gap-[3px] rounded-full px-1.5 py-1.5 tap duration-150 active:scale-95",
                    active
                      ? "bg-control text-control-foreground"
                      : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
                  )}
                >
                  <Icon name={tab.icon} className="text-[21px]" />
                  <span className="max-w-full truncate text-[10px] font-extrabold leading-[12px]">
                    {tab.label}
                  </span>
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Post a Task, in the middle of the buyer's tab bar: the one action, so its
 * icon sits in a solid brand pill while the sections around it stay plain.
 * It stays marked on every My Tasks page.
 */
function PostTaskTab({
  pathname,
  words,
}: {
  pathname: string;
  words: NavWords;
}) {
  const active = isActiveTab(pathname, "/tasks");
  return (
    <li className="flex min-w-0">
      <Link
        href="/tasks/new"
        aria-label={words.postTaskLabel}
        aria-current={pathname === "/tasks/new" ? "page" : undefined}
        className={cn(
          "flex min-h-[50px] w-full min-w-0 flex-col items-center justify-center gap-[3px] rounded-full px-1 py-1 tap duration-150 active:scale-95",
          active ? "text-foreground" : "text-foreground hover:bg-surface-muted",
        )}
      >
        <span className="flex h-[30px] w-[46px] items-center justify-center rounded-full bg-brand text-brand-foreground shadow-sm">
          <Icon name="add" className="text-[22px]" />
        </span>
        <span className="max-w-full truncate text-[10px] font-extrabold leading-[12px]">
          {words.postTask}
        </span>
      </Link>
    </li>
  );
}
