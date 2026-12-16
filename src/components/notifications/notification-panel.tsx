"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { ManageMenu, NotificationFeed } from "./notification-feed";

const WIDE = "(min-width: 1024px)";

/**
 * The bell. On a phone it opens the Notifications page (which works with the
 * back gesture and with links from push notifications). On a computer it
 * opens a side panel over the right of the page instead, so you keep your
 * place on the page you were on.
 */
export function BellLink({
  unread,
  label,
  className,
  children,
}: {
  unread: number;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Link
        href="/notifications"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={(e) => {
          if (pathname === "/notifications") return;
          if (typeof window !== "undefined" && window.matchMedia(WIDE).matches) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={className}
        data-unread={unread || undefined}
      >
        {children}
      </Link>
      {open ? <NotificationPanel onClose={close} /> : null}
    </>
  );
}

function NotificationPanel({ onClose }: { onClose: () => void }) {
  const t = useT();
  const w = t.notify.ui;
  const [refresh, setRefresh] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const startPath = useRef(pathname);

  // Close when a notice takes you to another page.
  useEffect(() => {
    if (pathname !== startPath.current) onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", key);
      back?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[80]">
      <button
        type="button"
        aria-label={w.close}
        tabIndex={-1}
        onClick={onClose}
        className="dim-in absolute inset-0 cursor-default bg-black/30"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notice-panel-title"
        tabIndex={-1}
        className="panel-in absolute bottom-3 right-3 top-3 flex w-[420px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-float outline-none"
      >
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <h2 id="notice-panel-title" className="min-w-0 flex-1 truncate text-xl">
            {w.title}
          </h2>
          <ManageMenu onMarked={() => setRefresh((n) => n + 1)} />
          <button
            type="button"
            onClick={onClose}
            aria-label={w.close}
            className={cn("flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface-muted hover:bg-hover")}
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4">
          <NotificationFeed refreshKey={refresh} onNavigate={onClose} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
