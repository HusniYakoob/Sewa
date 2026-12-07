"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type Slide = { src: string; alt: string; position?: string };

/**
 * Full-width photo carousel: a row of slides that snap into place as the
 * person swipes (CSS scroll snap, no library), with dots for where they are.
 * Anything passed as children (back and save buttons, badges) sits on top.
 */
export function PhotoCarousel({
  slides,
  label,
  children,
}: {
  slides: Slide[];
  label: string;
  children?: React.ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const many = slides.length > 1;

  return (
    <div className="relative h-[260px] overflow-hidden bg-surface-muted sm:h-[300px]">
      <div
        ref={scroller}
        role={many ? "region" : undefined}
        aria-roledescription={many ? "carousel" : undefined}
        aria-label={many ? label : undefined}
        tabIndex={many ? 0 : undefined}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
          if (i !== index) setIndex(i);
        }}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, i) => (
          <img
            key={s.src}
            src={s.src}
            alt={s.alt}
            loading={i === 0 ? "eager" : "lazy"}
            fetchPriority={i === 0 ? "high" : undefined}
            draggable={false}
            className="h-full w-full flex-none snap-center object-cover"
            style={s.position ? { objectPosition: s.position } : undefined}
          />
        ))}
      </div>

      {many ? (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-dock px-2 py-1.5"
        >
          {slides.map((s, i) => (
            <span
              key={s.src}
              className={cn(
                "h-1.5 rounded-full transition-[width]",
                i === index ? "w-3.5 bg-foreground" : "w-1.5 bg-muted-foreground/60",
              )}
            />
          ))}
        </span>
      ) : null}

      {children}
    </div>
  );
}
