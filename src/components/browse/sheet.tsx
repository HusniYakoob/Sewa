"use client";

import { StateArtwork, type StateArt } from "@/components/ui/state-artwork";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const CLOSE_MS = 220;

/**
 * Bottom sheet for Browse (Sort and Filters on a phone): slides up over a dim
 * backdrop, Escape or a tap outside closes it, the page behind does not
 * scroll, and the focus goes back to the button that opened it. Leaves the
 * way it came in, unless reduced motion is asked for.
 */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  footer,
  children,
  className,
  artwork,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  artwork?: StateArt;
}) {
  const [shown, setShown] = useState(open);
  const [closing, setClosing] = useState(false);
  if (open && (!shown || closing)) {
    setShown(true);
    setClosing(false);
  }
  if (!open && shown && !closing) setClosing(true);

  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });

  // Leaving: wait for the slide down, then unmount.
  useEffect(() => {
    if (!closing) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setTimeout(() => {
      setShown(false);
      setClosing(false);
    }, reduced ? 0 : CLOSE_MS);
    return () => clearTimeout(id);
  }, [closing]);

  // While open: Escape closes, the page does not scroll, focus moves in and back out.
  useEffect(() => {
    if (!shown) return;
    opener.current = document.activeElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latestClose.current();
      if (e.key !== "Tab" || !panel.current) return;
      // Keep Tab inside the sheet.
      const items = panel.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = before;
      if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
    };
  }, [shown]);

  if (!shown) return null;
  return createPortal(
    <>
      <div
        aria-hidden
        onClick={onClose}
        className={cn("fixed inset-0 z-[60] bg-black/45", closing ? "fade-out" : "backdrop-in")}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "fixed inset-x-0 bottom-0 z-[61] mx-auto flex max-h-[88dvh] w-full max-w-xl flex-col rounded-t-2xl border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-float outline-none",
          closing ? "sheet-out" : "sheet-in",
          className,
        )}
      >
        <span aria-hidden className="mx-auto mt-2 h-1 w-10 flex-none rounded-full bg-border-strong" />
        <div className="flex flex-none items-center gap-3 px-5 pb-2 pt-2.5">
          {artwork ? <StateArtwork name={artwork} size={40} /> : null}
          <h2 id={titleId} className="min-w-0 flex-1 text-[20px]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-surface-muted hover:bg-hover tap active:scale-95"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
        {footer ? <div className="flex-none border-t border-border px-5 py-3">{footer}</div> : null}
      </div>
    </>,
    document.body,
  );
}
