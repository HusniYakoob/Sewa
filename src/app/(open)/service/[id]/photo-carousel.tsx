"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { ART_SIZES, artAspect, artImg } from "@/lib/art-image";

export type Slide = { src: string; alt: string };

/**
 * Full-width photo carousel: a row of slides that snap into place as the
 * person swipes (CSS scroll snap, no library), with dots for where they are.
 * Anything passed as children (back and save buttons, badges) sits on top.
 * On a computer it is taller with rounded corners, and arrow buttons move
 * between photos for mouse users.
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
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [photoRatios, setPhotoRatios] = useState<Record<string, string>>({});
  const active = slides[index]?.src;
  const ratio = artAspect(active) ?? (active && photoRatios[active]) ?? "3 / 2";
  const many = slides.length > 1;

  function go(to: number) {
    const el = scroller.current;
    if (!el) return;
    const i = Math.max(0, Math.min(slides.length - 1, to));
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  const arrow =
    "absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-dock text-foreground shadow-card tap hover:bg-surface disabled:opacity-0 lg:flex";

  return (
    <div className="relative overflow-hidden bg-surface-muted lg:rounded-xl" style={{ aspectRatio: ratio }}>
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
            {...artImg(s.src, ART_SIZES.detail)}
            alt={s.alt}
            loading={i === 0 ? "eager" : "lazy"}
            fetchPriority={i === 0 ? "high" : undefined}
            draggable={false}
            onLoad={(event) => {
              if (artAspect(s.src)) return;
              const { naturalWidth, naturalHeight } = event.currentTarget;
              if (naturalWidth && naturalHeight) {
                setPhotoRatios((current) => ({ ...current, [s.src]: `${naturalWidth} / ${naturalHeight}` }));
              }
            }}
            className="h-full w-full flex-none snap-center object-contain"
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

      {many ? (
        <>
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label={t.web.previousPhoto}
            className={cn(arrow, "left-3")}
          >
            <Icon name="chevron_left" className="text-[20px]" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            disabled={index === slides.length - 1}
            aria-label={t.web.nextPhoto}
            className={cn(arrow, "right-3")}
          >
            <Icon name="chevron_right" className="text-[20px]" />
          </button>
        </>
      ) : null}

      {children}
    </div>
  );
}
