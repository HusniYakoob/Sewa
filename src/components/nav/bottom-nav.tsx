"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import type { Dictionary } from "@/i18n/dictionaries";

type Tab = { href: string; label: string; icon: string };
type NavWords = Dictionary["nav"];

const buyerTabs = (t: NavWords): Tab[] => [
  { href: "/home", label: t.home, icon: "home" },
  { href: "/categories", label: t.services, icon: "grid_view" },
  { href: "/bookings", label: t.bookings, icon: "event" },
  { href: "/chats", label: t.chat, icon: "chat_bubble" },
  { href: "/account", label: t.account, icon: "person" },
];

const sellerTabs = (t: NavWords): Tab[] => [
  { href: "/home", label: t.dashboard, icon: "space_dashboard" },
  { href: "/services", label: t.myAds, icon: "campaign" },
  { href: "/bookings", label: t.jobs, icon: "event" },
  { href: "/earnings", label: t.wallet, icon: "account_balance_wallet" },
  { href: "/account", label: t.account, icon: "person" },
];

/**
 * Floating pill nav — a rounded bar overlapping the content, active tab
 * expands to show its label. Buyer vs. seller tabs follow the account's
 * current context (the Buying<->Selling toggle), not the fixed role.
 */
export function BottomNav({ context, words }: { context: "buyer" | "seller"; words: NavWords }) {
  const pathname = usePathname();
  const tabs = context === "seller" ? sellerTabs(words) : buyerTabs(words);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex max-w-md items-center gap-1 rounded-full border border-border bg-surface p-[7px] shadow-[0_12px_30px_rgba(131,77,251,.18)] dark:shadow-[0_12px_30px_rgba(0,0,0,.45)]">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(tab.href + "/");
          return (
            <li key={tab.href} className={cn("flex", active ? "flex-[1.6]" : "flex-1")}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 w-full items-center justify-center gap-1.5 rounded-full transition-all",
                  active ? "bg-brand text-white" : "text-muted-foreground",
                )}
              >
                <Icon name={tab.icon} filled={active} className="text-[22px]" />
                {active ? (
                  <span className="truncate text-[13px] font-extrabold">{tab.label}</span>
                ) : (
                  <span className="sr-only">{tab.label}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
