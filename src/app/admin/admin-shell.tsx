"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import { ButtonBase } from "@/components/ui/button-base";
import { cn } from "@/lib/utils";
import { areaOf, canUse } from "@/lib/console-roles";
import { MarqueeText } from "@/components/ui/marquee-text";

type Item = { href: string; label: string; icon: string; badge?: keyof Counts };
export type Counts = {
  refunds: number;
  nic: number;
  ads: number;
  tasks: number;
  companies: number;
  reports: number;
  support: number;
  sos: number;
  chargebacks: number;
  privacy: number;
  flags: number;
  health: number;
};

/** The console's sections, grouped by the kind of work. */
const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Home", icon: "home" },
      { href: "/admin/money", label: "Money", icon: "account_balance" },
      { href: "/admin/health", label: "System Health", icon: "error", badge: "health" },
    ],
  },
  {
    title: "Jobs and Money",
    items: [
      { href: "/admin/bookings", label: "Bookings", icon: "event" },
      { href: "/admin/chats", label: "Chats", icon: "chat" },
      { href: "/admin/refunds", label: "Refunds", icon: "currency_exchange", badge: "refunds" },
      { href: "/admin/chargebacks", label: "Chargebacks", icon: "credit_card", badge: "chargebacks" },
      { href: "/admin/payouts", label: "Payouts", icon: "payments" },
      { href: "/admin/invites", label: "Invites", icon: "redeem" },
    ],
  },
  {
    title: "Trust and Safety",
    items: [
      { href: "/admin/support", label: "Support Inbox", icon: "support_agent", badge: "support" },
      { href: "/admin/reports", label: "Reports", icon: "flag", badge: "reports" },
      { href: "/admin/flags", label: "Fraud Flags", icon: "report", badge: "flags" },
      { href: "/admin/privacy", label: "Privacy", icon: "lock", badge: "privacy" },
    ],
  },
  {
    title: "Checks",
    items: [
      { href: "/admin/ads", label: "Ads", icon: "campaign", badge: "ads" },
      { href: "/admin/tasks", label: "Tasks", icon: "work", badge: "tasks" },
      { href: "/admin/nic", label: "NIC Checks", icon: "badge", badge: "nic" },
      { href: "/admin/companies", label: "Companies", icon: "apartment", badge: "companies" },
      { href: "/admin/audit", label: "Audit Log", icon: "history" },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/admin/users", label: "Users", icon: "group" },
      { href: "/admin/sellers", label: "Sellers", icon: "storefront" },
    ],
  },
  {
    title: "Setup",
    items: [
      { href: "/admin/categories", label: "Categories", icon: "category" },
      { href: "/admin/prices", label: "Prices", icon: "receipt_long" },
      { href: "/admin/boosts", label: "Boosts", icon: "trending_up" },
      { href: "/admin/words", label: "Blocked Words", icon: "block" },
      { href: "/admin/places", label: "Places", icon: "location_on" },
      { href: "/admin/settings", label: "Switches", icon: "tune" },
      { href: "/admin/team", label: "Team", icon: "manage_accounts" },
    ],
  },
];

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/");
}

function Nav({ counts, roles, onNavigate }: { counts: Counts; roles: string[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  // Only the sections this person's console roles may open.
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => canUse(roles, areaOf(i.href))) })).filter((g) => g.items.length);
  return (
    <nav aria-label="Console" className="flex flex-col gap-5 px-3 py-4">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
            {g.title}
          </p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((item) => {
              const active = isActive(pathname, item.href);
              const n = item.badge ? counts[item.badge] : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[14px] font-bold tap",
                      active ? "bg-control text-control-foreground" : "text-foreground hover:bg-surface-muted",
                    )}
                  >
                    <Icon name={item.icon} className="flex-none text-[18px]" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {n > 0 ? (
                      <span
                        aria-label={`${n} waiting`}
                        className="inline-flex min-w-6 justify-center rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-brand-foreground"
                      >
                        {n}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Who is signed in, and Sign Out, at the foot of the menu. */
function Account({ name, email }: { name: string; email: string | null }) {
  return (
    <div className="border-t border-border p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-3 px-1 py-2">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand font-display text-[16px] font-extrabold uppercase text-brand-foreground">
          {name.trim()[0] ?? "A"}
        </span>
        <div className="min-w-0 flex-1">
          <MarqueeText className="text-[14px] font-extrabold">{name}</MarqueeText>
          <MarqueeText className="text-xs text-muted-foreground">{email ?? "Admin"}</MarqueeText>
        </div>
      </div>
      <form action={signOut} className="mt-2">
        <ButtonBase
          type="submit"
          confirm={{
            title: "Sign Out of the Console?",
            body: "You will need your email and password, or Google, to sign in again.",
            confirmLabel: "Sign Out",
          }}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border-strong text-[14px] font-extrabold tap hover:bg-surface-muted active:scale-[.98]"
        >
          <Icon name="logout" className="text-[17px]" />
          Sign Out
        </ButtonBase>
      </form>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/admin" aria-label="Sewa Admin Home" className="inline-flex min-h-11 items-center gap-2">
      <Logo size={24} />
      <span className="rounded-full bg-surface-muted px-[7px] py-[3px] text-[10px] font-extrabold uppercase tracking-[0.06em]">
        Admin
      </span>
    </Link>
  );
}

/**
 * The frame of every console page. On a computer the menu is a sidebar that
 * is always there. On a phone or tablet a top bar holds the brand on the left
 * and the menu button on the right, within easy reach of the thumb; the menu
 * slides in from the right with the same list, and your
 * account and Sign Out sit at its foot, as in the app.
 */
export function AdminShell({
  name,
  email,
  counts,
  roles,
  children,
}: {
  name: string;
  email: string | null;
  counts: Counts;
  roles: string[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [shownFor, setShownFor] = useState(pathname);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const waiting = counts.refunds + counts.nic + counts.ads + counts.companies + counts.reports + counts.support + counts.sos + counts.chargebacks + counts.privacy + counts.flags;

  // A new page closes the menu.
  if (shownFor !== pathname) {
    setShownFor(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const menu = menuBtn.current;
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", onKey);
      menu?.focus();
    };
  }, [open]);

  return (
    <div className="min-h-dvh bg-background">
      {/* Sidebar: computers only. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-border bg-background lg:flex">
        <div className="flex h-[68px] flex-none items-center px-6">
          <Brand />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Nav counts={counts} roles={roles} />
        </div>
        <Account name={name} email={email} />
      </aside>

      {/* Top bar: phones and tablets. */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-[60px] max-w-[1000px] items-center gap-2 px-3 sm:px-5">
          <Brand />
          <span className="flex-1" />
          <button
            ref={menuBtn}
            type="button"
            onClick={() => setOpen(true)}
            aria-label={waiting ? `Menu, ${waiting} waiting` : "Menu"}
            aria-expanded={open}
            aria-controls="admin-menu"
            className="relative inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95"
          >
            <Icon name="menu" className="text-[20px]" />
            {waiting ? (
              <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface-muted bg-danger" />
            ) : null}
          </button>
        </div>
      </header>

      {/* Menu drawer: phones and tablets. Kept mounted so it can slide. */}
      <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "" : "pointer-events-none")} aria-hidden={!open}>
        <div
          onClick={() => setOpen(false)}
          className={cn(
            "absolute inset-0 bg-black/45 transition-opacity duration-200 motion-reduce:transition-none",
            open ? "opacity-100" : "opacity-0",
          )}
        />
        <aside
          id="admin-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Console menu"
          inert={!open}
          className={cn(
            "absolute inset-y-0 right-0 flex w-[300px] max-w-[86vw] flex-col bg-background shadow-float transition-transform duration-[260ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none",
            open ? "translate-x-0" : "translate-x-full",
          )}
        >
          <div className="flex h-[60px] flex-none items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] box-content">
            <span className="pl-3">
              <Brand />
            </span>
            <button
              ref={closeBtn}
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover active:scale-95"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <Nav counts={counts} roles={roles} onNavigate={() => setOpen(false)} />
          </div>
          <Account name={name} email={email} />
        </aside>
      </div>

      <div className="lg:pl-[264px]">
        <main className="mx-auto max-w-[1000px] px-5 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:pt-10">
          {counts.sos > 0 ? (
            <Link
              href="/admin/support?f=sos"
              className="mb-5 flex min-h-12 items-center gap-2.5 rounded-xl bg-danger px-4 py-3 text-[14px] font-extrabold text-danger-foreground tap"
            >
              <Icon name="sos" className="flex-none text-[20px]" />
              <span className="flex-1">{counts.sos === 1 ? "1 SOS alert needs someone now" : `${counts.sos} SOS alerts need someone now`}</span>
              <Icon name="chevron_right" className="flex-none text-[18px]" />
            </Link>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
