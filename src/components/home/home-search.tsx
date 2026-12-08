"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { SwapText } from "@/components/home/swap-text";
import { cn } from "@/lib/utils";

const EVERY = 3000;

/**
 * Home's search field (it opens Browse). While nobody is on it, the words
 * inside change every three seconds between a few example searches, sliding
 * up and fading; screen readers hear the plain "Search services or pros"
 * once. With reduced motion the plain words stay. The round button on the
 * right is the field's enter key.
 */
export function HomeSearch({
  href,
  label,
  hints,
  className,
}: {
  href: string;
  label: string;
  hints: string[];
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMoving(!reduce.matches);
    update();
    reduce.addEventListener("change", update);
    return () => reduce.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!moving || focused || hints.length < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % hints.length);
    }, EVERY);
    return () => clearInterval(timer);
  }, [moving, focused, hints.length]);

  return (
    <Link
      href={href}
      aria-label={label}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={cn(
        "group flex min-h-[54px] items-center gap-2.5 rounded-xl border border-border bg-surface-muted py-1.5 pl-3.5 pr-1.5 hover:bg-hover tap active:scale-[.99] lg:min-h-[58px] lg:pl-4",
        className,
      )}
    >
      <Icon name="search" className="flex-none text-lg" />
      <span aria-hidden className="min-w-0 flex-1 text-sm text-muted-foreground lg:text-[15px]">
        {/* The example searches before the page has loaded (so the first one
            shows at once) and while it moves; the plain words otherwise. */}
        {moving ? <SwapText text={hints[index] ?? label} /> : <span className="block truncate motion-safe:hidden">{label}</span>}
        {!moving ? <span className="hidden truncate motion-safe:block">{hints[0] ?? label}</span> : null}
      </span>
      <span
        aria-hidden
        className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand text-brand-foreground group-hover:bg-brand-hover lg:h-[44px] lg:w-[44px]"
      >
        <Icon name="arrow_forward" className="text-[17px]" />
      </span>
    </Link>
  );
}
