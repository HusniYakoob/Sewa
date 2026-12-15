"use client";

import { Icon } from "@/components/ui/icon";

export function BackToTop({ label }: { label: string }) {
  function scrollToTop() {
    document.getElementById("home-top")?.focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <button
      type="button"
      onClick={scrollToTop}
      className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg px-3 text-xs font-bold text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Icon name="keyboard_arrow_up" className="text-base" />
      {label}
    </button>
  );
}
