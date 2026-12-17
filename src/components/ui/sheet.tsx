"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./icon";

/**
 * A bottom sheet on a phone and a centred card on a computer, the same frame
 * as the confirmation dialog: a title, an optional line under it, a close
 * button, and whatever the caller puts inside. Escape, a tap outside and the
 * close button all call onClose.
 */
export function Sheet({
  title,
  body,
  closeLabel,
  onClose,
  children,
}: {
  title: string;
  body?: string;
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const keep = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Tab") e.stopPropagation();
    };
    d?.addEventListener("keydown", keep);
    return () => {
      d?.removeEventListener("keydown", keep);
      root.style.overflow = before;
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="confirm-sheet m-0 mt-auto w-full max-w-none bg-transparent p-0 text-foreground backdrop:bg-black/55 sm:m-auto sm:max-w-[440px]"
    >
      <div className="rounded-t-[28px] bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3 shadow-float sm:rounded-[28px] sm:p-6">
        <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-border-strong sm:hidden" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[20px] leading-tight">
              {title}
            </h2>
            {body ? <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground">{body}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="-mr-2 -mt-1 flex h-11 w-11 flex-none items-center justify-center rounded-full hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
