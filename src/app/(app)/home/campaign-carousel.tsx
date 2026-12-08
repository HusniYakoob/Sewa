"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { artImg } from "@/lib/art-image";

export type CampaignSlide = {
  href: string;
  title: string;
  description: string;
  action?: string;
  artwork: string;
};

export function CampaignCarousel({
  slides,
  label,
  className,
}: {
  slides: CampaignSlide[];
  label: string;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function showSlide(slide: number) {
    const el = track.current;
    if (!el) return;
    el.scrollTo({
      left: slide * el.clientWidth,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section aria-label={label} className={cn("min-w-0", className)}>
      <div
        ref={track}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(event) => {
          const el = event.currentTarget;
          const active = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
          setIndex(Math.max(0, Math.min(active, slides.length - 1)));
        }}
      >
        {slides.map((slide, slideIndex) => (
          <Link
            key={slide.href}
            href={slide.href}
            className="group grid min-h-[179px] w-full flex-none snap-center grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] overflow-hidden bg-surface-muted text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring lg:min-h-[340px]"
          >
            <div className="flex min-w-0 flex-col items-start justify-center px-3.5 py-4 lg:px-6 lg:py-8">
              <h2 className="mb-1.5 max-w-[260px] text-[22px] leading-[1.08] sm:text-[25px] lg:text-[31px]">
                {slide.title}
              </h2>
              <p className="mb-2.5 text-[12px] lg:mb-4 lg:text-[14px]">{slide.description}</p>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-2.5 py-1 text-xs font-extrabold text-brand-foreground group-hover:bg-brand-hover lg:min-h-11 lg:px-4 lg:text-sm">
                {slide.action ? slide.action : null}
                <Icon name="arrow_forward" className="text-sm" />
              </span>
            </div>
            <div className="relative min-w-0">
              <img
                {...artImg(slide.artwork, "(min-width: 1024px) 600px, 90vw")}
                alt=""
                loading={slideIndex === 0 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
            </div>
          </Link>
        ))}
      </div>
      <div className="-mb-1 flex justify-center">
        {slides.map((slide, slideIndex) => (
          <button
            key={slide.href}
            type="button"
            aria-label={slide.title}
            aria-current={index === slideIndex ? "true" : undefined}
            className="flex h-11 w-11 items-center justify-center rounded-full"
            onClick={() => showSlide(slideIndex)}
          >
            <span aria-hidden className={cn("h-1.5 rounded-full", index === slideIndex ? "w-[18px] bg-foreground" : "w-1.5 bg-muted-foreground/60")} />
          </button>
        ))}
      </div>
    </section>
  );
}
