"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/(auth)/actions";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { ButtonBase } from "@/components/ui/button-base";
import { MarqueeText } from "@/components/ui/marquee-text";

/**
 * The account avatar in the computer top bar: opens a small menu with the
 * account pages and Sign Out. Closes on a click outside, Escape, or when a
 * page opens.
 */
export function AccountMenu({ name, avatarUrl }: { name?: string | null; avatarUrl?: string | null }) {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // A new page closes the menu.
  if (open && openedOn !== pathname) setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const links = [
    { href: "/account", icon: "person", label: t.account.home.title },
    { href: "/chats", icon: "chat", label: t.account.menu.messages },
    { href: "/settings", icon: "settings", label: t.account.menu.settings },
    { href: "/help", icon: "help", label: t.account.menu.help },
  ];

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={t.nav.account}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setOpenedOn(pathname);
          setOpen((v) => !v);
        }}
        className="flex items-center gap-1 rounded-full p-0.5 pr-2 tap hover:bg-surface-muted"
      >
        <Avatar avatarUrl={avatarUrl} name={name} size="sm" className="h-10 w-10" />
        <Icon name="expand_more" className="text-[17px] text-muted-foreground" />
      </button>

      {open ? (
        <div
          role="menu"
          className="fade-in absolute right-0 top-[calc(100%+8px)] z-50 w-[260px] overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-float"
        >
          <div className="flex items-center gap-2.5 border-b border-border px-2.5 pb-3 pt-2">
            <Avatar avatarUrl={avatarUrl} name={name} size="md" />
            <MarqueeText className="min-w-0 flex-1 text-[15px] font-bold">{name || t.account.home.you}</MarqueeText>
          </div>
          <div className="py-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-lg px-2.5 text-sm font-extrabold hover:bg-surface-muted"
              >
                <Icon name={l.icon} className="text-[17px]" />
                {l.label}
              </Link>
            ))}
          </div>
          <form action={signOut} className="border-t border-border pt-1">
            <ButtonBase
              type="submit"
              role="menuitem"
              className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-extrabold text-danger hover:bg-surface-muted"
              confirm={{ title: t.ask.signOut.title, body: t.ask.signOut.body, confirmLabel: t.ask.signOut.ok }}
            >
              <Icon name="logout" className="text-[17px]" />
              {t.account.home.signOut}
            </ButtonBase>
          </form>
        </div>
      ) : null}
    </div>
  );
}
