"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

const EVENT = "sewa:toast";
const SHOW_MS = 3200;

/** Show a short confirmation ("Ad paused.") at the bottom of the screen. */
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

/**
 * Where toasts appear: above the bottom bar on a phone, at the bottom
 * corner on a computer. Read out by screen readers, gone after a few seconds.
 */
export function Toaster() {
  const [item, setItem] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    const show = (e: Event) => {
      const text = String((e as CustomEvent).detail ?? "");
      if (text) setItem({ id: Date.now(), text });
    };
    addEventListener(EVENT, show);
    return () => removeEventListener(EVENT, show);
  }, []);

  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => setItem(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [item]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(max(12px,env(safe-area-inset-bottom))+80px)] z-[70] flex justify-center px-4 lg:bottom-6"
    >
      {item ? (
        <p
          key={item.id}
          className={cn(
            "toast-in flex max-w-md items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-bold text-background shadow-float",
          )}
        >
          <Icon name="check_circle" className="flex-none text-[18px]" />
          {item.text}
        </p>
      ) : null}
    </div>
  );
}
