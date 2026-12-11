"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { StateArtwork } from "@/components/ui/state-artwork";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { Sort } from "@/app/(app)/browse/filters";
import { useBrowse } from "./browse-shell";
import { Sheet } from "./sheet";

/**
 * The Sort chip: a bottom sheet of choices on a phone, a small menu under the
 * chip on a computer. Nearest is offered only when the buyer has chosen
 * a place and distances can be worked out.
 */
export function SortMenu({ nearUsable }: { nearUsable: boolean }) {
  const tf = useT().browse.filters;
  const { filters, update } = useBrowse();
  const [mode, setMode] = useState<"closed" | "sheet" | "popover">("closed");
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const options: { value: Sort; label: string; hint?: string; icon: string }[] = [
    { value: "recommended", label: tf.recommended, icon: "auto_awesome" },
    ...(nearUsable
      ? [{ value: "nearest" as const, label: tf.nearest, hint: tf.nearestHint, icon: "location_on" }]
      : []),
    { value: "price_asc", label: tf.priceLow, icon: "trending_up" },
    { value: "price_desc", label: tf.priceHigh, icon: "trending_down" },
    { value: "rating", label: tf.topRated, icon: "star" },
  ];
  const current = options.find((o) => o.value === filters.sort) ?? options[0];

  function choose(value: Sort) {
    setMode("closed");
    if (value !== filters.sort) update({ sort: value });
    button.current?.focus();
  }

  // The menu closes on Escape or a click outside it.
  useEffect(() => {
    if (mode !== "popover") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMode("closed");
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setMode("closed");
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [mode]);

  const list = (
    <div role="radiogroup" aria-label={tf.sortBy} className="flex flex-col">
      {options.map((o) => {
        const selected = o.value === current.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => choose(o.value)}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left hover:bg-surface-muted tap"
          >
            <span
              aria-hidden
              className={cn(
                "flex h-5 w-5 flex-none items-center justify-center rounded-full border-2",
                selected ? "border-foreground" : "border-border-strong",
              )}
            >
              {selected ? <span className="h-2.5 w-2.5 rounded-full bg-foreground" /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm", selected ? "font-extrabold" : "font-semibold")}>{o.label}</span>
              {o.hint ? <span className="block text-xs text-muted-foreground">{o.hint}</span> : null}
            </span>
            <Icon name={o.icon} filled={o.icon === "star"} className="flex-none text-[16px] text-muted-foreground" />
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={box} className="relative flex-none">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={mode !== "closed"}
        onClick={() =>
          setMode(mode !== "closed" ? "closed" : matchMedia("(min-width: 1024px)").matches ? "popover" : "sheet")
        }
        className={cn(
          "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-extrabold tap active:scale-[.98] lg:min-h-[49px] lg:px-4",
          filters.sort !== "recommended" ? "bg-brand text-brand-foreground" : "bg-surface-muted hover:bg-hover",
        )}
      >
        <Icon name="swap_vert" className="text-[15px]" />
        <span className="sr-only lg:not-sr-only lg:opacity-70">
          {tf.sortBy}:
        </span>
        {current.label}
        <Icon
          name="expand_more"
          className={cn("text-[15px] transition-transform duration-200", mode === "popover" && "rotate-180")}
        />
      </button>

      {mode === "popover" ? (
        <div
          role="dialog"
          aria-label={tf.sortBy}
          className="fade-in absolute right-0 top-[calc(100%+8px)] z-50 w-[300px] rounded-xl border border-border bg-surface p-1.5 shadow-float"
        >
          <div className="flex items-center gap-2 border-b border-border px-2.5 pb-1.5 text-sm font-bold">
            <StateArtwork name="sort" size={32} />
            {tf.sortBy}
          </div>
          {list}
        </div>
      ) : null}

      <Sheet open={mode === "sheet"} onClose={() => setMode("closed")} title={tf.sortBy} closeLabel={tf.close} artwork="sort">
        <div className="-mx-2.5 pb-2">{list}</div>
      </Sheet>
    </div>
  );
}
