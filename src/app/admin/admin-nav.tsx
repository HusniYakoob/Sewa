"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS: [string, string][] = [
  ["/admin", "Home"],
  ["/admin/money", "Money"],
  ["/admin/bookings", "Bookings"],
  ["/admin/payouts", "Payouts"],
  ["/admin/refunds", "Refunds"],
  ["/admin/ads", "Ads"],
  ["/admin/categories", "Categories"],
  ["/admin/nic", "NIC"],
  ["/admin/sellers", "Sellers"],
  ["/admin/users", "Users"],
  ["/admin/companies", "Companies"],
  ["/admin/prices", "Prices"],
  ["/admin/boosts", "Boosts"],
  ["/admin/words", "Words"],
  ["/admin/places", "Places"],
  ["/admin/settings", "Switches"],
  ["/admin/audit", "Log"],
];

/** Console navigation: the current section is an ink pill. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <ul className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 py-0.5">
      {LINKS.map(([href, label]) => {
        const active = href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");
        return (
          <li key={href} className="flex-none">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 text-[13px] font-extrabold",
                active ? "bg-control text-control-foreground" : "bg-surface-muted hover:bg-hover",
              )}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
