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
 * Bottom dock (Design V2): a floating rounded bar with every destination
 * labelled; the current one is an ink pill. Buyer and seller tabs follow the
 * account's current context (the Buying and Selling switch).
 */
export function BottomNav({ context, words }: { context: "buyer" | "seller"; words: NavWords }) {
  const pathname = usePathname();
  const tabs = context === "seller" ? sellerTabs(words) : buyerTabs(words);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
      <ul className="mx-auto grid max-w-[530px] auto-cols-fr grid-flow-col gap-[5px] rounded-[25px] border border-border-strong bg-dock p-[5px] shadow-[0_6px_22px_rgb(0_0_0/0.13)] backdrop-blur-xl backdrop-saturate-150">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(tab.href + "/");
          return (
            <li key={tab.href} className="flex min-w-0">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex min-h-[53px] w-full min-w-0 flex-col items-center justify-center gap-[3px] rounded-[19px] px-1 text-[10px] font-extrabold transition-colors duration-150",
                  active ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:bg-surface-muted",
                )}
              >
                <Icon name={tab.icon} className="text-[19px] transition-transform group-active:scale-90" />
                <span className="max-w-full truncate">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
