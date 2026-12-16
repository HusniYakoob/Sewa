"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

const BUTTON =
  "inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted tap hover:bg-hover disabled:pointer-events-none disabled:opacity-40";

/**
 * A row of cards that slides sideways, with the section title on the left
 * and Previous and Next buttons on the right, as app carousels do. The row
 * stays inside the page's side margins; each tap moves about one view.
 */
export function Rail({
  title,
  prevLabel,
  nextLabel,
  children,
}: {
  title: string;
  prevLabel: string;
  nextLabel: string;
  children: React.ReactNode;
}) {
  const row = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const check = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
    });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    check();
    el.addEventListener("scroll", check, { passive: true });
    const resize = new ResizeObserver(check);
    resize.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      resize.disconnect();
    };
  }, [check]);

  const move = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const step = card ? card.offsetWidth + gap : el.clientWidth;
    // Whole cards that fit in view, at least one.
    const per = Math.max(1, Math.floor((el.clientWidth + gap) / step));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * per * step, behavior: reduce ? "auto" : "smooth" });
  };

  const scrolls = !(edges.start && edges.end);

  return (
    <>
      <div className="mb-[11px] flex items-center justify-between gap-3">
        <h2 className="text-[23px] lg:text-[28px]">{title}</h2>
        {scrolls ? (
          <div className="flex flex-none gap-2">
            <button type="button" onClick={() => move(-1)} disabled={edges.start} aria-label={prevLabel} className={BUTTON}>
              <Icon name="chevron_left" className="text-lg" />
            </button>
            <button type="button" onClick={() => move(1)} disabled={edges.end} aria-label={nextLabel} className={BUTTON}>
              <Icon name="chevron_right" className="text-lg" />
            </button>
          </div>
        ) : null}
      </div>
      <ul
        ref={row}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] lg:gap-5 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
    </>
  );
}
