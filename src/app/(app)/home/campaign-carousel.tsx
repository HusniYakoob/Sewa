"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { SwapText } from "@/components/home/swap-text";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { artImg } from "@/lib/art-image";

export type CampaignSlide = {
  href: string;
  kicker: string;
  title: string;
  description: string;
  action: string;
  artwork: string;
  /** Where the picture's subject sits, as CSS object-position. */
  focus?: string;
};

/** How long each slide stays, in milliseconds. */
const SCENE = 7000;
/** After a swipe or a tap on a dot, the slides wait this long. */
const HOLD = 12000;
/** The picture closes in slowly over its time on screen, then a little more. */
const ZOOM_MS = SCENE + 1500;
const SIZES = "(min-width: 1024px) 480px, (min-width: 640px) 90vw, 100vw";

/** Each picture is fetched and decoded once, before it is shown. */
const decoded = new Map<string, Promise<void>>();
function ready(artwork: string): Promise<void> {
  let p = decoded.get(artwork);
  if (!p) {
    const props = artImg(artwork, SIZES);
    const img = new Image();
    if (props.sizes) img.sizes = props.sizes;
    if (props.srcSet) img.srcset = props.srcSet;
    if (props.src) img.src = props.src;
    p = (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
    decoded.set(artwork, p);
  }
  // Never held up for long by a slow connection.
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, 1500))]);
}


function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduce;
}

/**
 * Home's highlights, after Crossed's PlacesHero: one picture at a time,
 * cross-fading into the next with a slow zoom, the words below it changing
 * with it (the kicker slides up). It moves on every few seconds only while it
 * is on screen and the app is in front, waits longer after a swipe or a tap
 * on a dot, and never shows a half-loaded picture: the next one is fetched
 * and decoded first. With reduced motion it stays still until swiped.
 *
 * Phone: the picture on top, the words and button below. Computer: the words
 * beside the picture.
 */
export function CampaignCarousel({
  slides,
  label,
  className,
}: {
  slides: CampaignSlide[];
  label: string;
  className?: string;
}) {
  const t = useT();
  const still = useReducedMotion();
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  // Pictures join the page only once they are wanted, so Home does not load
  // every slide's artwork at once.
  const [mounted, setMounted] = useState<Set<number>>(() => new Set([0]));
  const [onScreen, setOnScreen] = useState(true);
  const [paused, setPaused] = useState(false);
  // Each slide's turn: the active dot fills over `ms`, and the slide moves on
  // when the fill ends (so a pause, off screen or in use, pauses both).
  const [cycle, setCycle] = useState({ key: 0, ms: SCENE });
  const frame = useRef<HTMLDivElement>(null);
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const mount = (i: number) =>
    setMounted((m) => {
      if (m.has(i)) return m;
      const next = new Set(m);
      next.add(i);
      return next;
    });

  // Only moves while it can be seen: on screen, and the app in front.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let visible = true;
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        setOnScreen(visible && !document.hidden);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    const visibility = () => setOnScreen(visible && !document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // The next picture, and the one before for a swipe back, are always ready.
  useEffect(() => {
    if (count < 2) return;
    for (const i of [(index + 1) % count, (index + count - 1) % count]) {
      ready(slides[i].artwork).then(() => mount(i));
    }
  }, [index, count, slides]);

  // The slow zoom on the picture that has just come in.
  useEffect(() => {
    const img = images.current[index];
    if (!img || still || typeof img.animate !== "function") return;
    const a = img.animate([{ transform: "scale(1.05)" }, { transform: "scale(1)" }], {
      duration: ZOOM_MS,
      easing: "linear",
      fill: "forwards",
    });
    return () => a.cancel();
  }, [index, still]);

  const playing = !still && onScreen && !paused && count > 1;
  const advance = () => {
    const next = (index + 1) % count;
    ready(slides[next].artwork).then(() => {
      mount(next);
      setPrev(index);
      setIndex(next);
      setCycle((c) => ({ key: c.key + 1, ms: SCENE }));
    });
  };

  const go = (i: number) => {
    const to = (i + count) % count;
    if (to === index) return;
    setCycle((c) => ({ key: c.key + 1, ms: HOLD }));
    mount(to);
    ready(slides[to].artwork);
    setPrev(index);
    setIndex(to);
  };

  const onPointerDown = (e: PointerEvent) => {
    touch.current = { x: e.clientX, y: e.clientY };
    swiped.current = false;
  };
  const onPointerUp = (e: PointerEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      go(index + (dx < 0 ? 1 : -1));
    }
  };

  const slide = slides[index];
  if (!slide) return null;

  return (
    <section
      aria-label={label}
      aria-roledescription="carousel"
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border border-border bg-surface lg:flex lg:min-h-[340px] lg:flex-row-reverse",
        className,
      )}
    >
      {/* The pictures */}
      <div
        ref={frame}
        className="relative aspect-[16/9] touch-pan-y select-none overflow-hidden bg-surface-muted sm:aspect-[2/1] lg:aspect-auto lg:w-[46%] lg:flex-none"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (touch.current = null)}
      >
        {slides.map((s, i) =>
          mounted.has(i) ? (
            <img
              key={s.artwork}
              ref={(el) => {
                images.current[i] = el;
              }}
              {...artImg(s.artwork, SIZES)}
              alt=""
              draggable={false}
              decoding="async"
              fetchPriority={i === 0 ? "high" : undefined}
              style={{ objectPosition: s.focus }}
              className={cn(
                "absolute inset-0 h-full w-full object-cover will-change-transform",
                "transition-opacity duration-[1200ms] ease-[cubic-bezier(.4,0,.2,1)] motion-reduce:transition-none",
                i === index ? "z-[2] opacity-100" : i === prev ? "z-[1] opacity-100" : "z-0 opacity-0",
              )}
            />
          ) : null,
        )}
        {/* A tap on the picture opens the slide, unless it was a swipe. */}
        <Link
          href={slide.href}
          tabIndex={-1}
          aria-hidden
          draggable={false}
          onClick={(e) => {
            if (swiped.current) {
              e.preventDefault();
              swiped.current = false;
            }
          }}
          className="absolute inset-0 z-[3]"
        />
        {count > 1 ? (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-12 bg-gradient-to-t from-black/40 to-transparent" />
            <div className="absolute inset-x-0 bottom-0.5 z-[4] flex justify-center">
              {slides.map((s, i) => (
                <button
                  key={s.artwork}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={fill(t.browse.home.slideOf, { n: i + 1, total: count })}
                  aria-current={i === index ? "true" : undefined}
                  className="flex h-7 items-center px-[3px]"
                >
                  <span
                    className={cn(
                      "relative block h-1.5 overflow-hidden rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none",
                      i === index ? "w-7 bg-white/40" : "w-1.5 bg-white/55",
                    )}
                  >
                    {i === index ? (
                      <span
                        key={cycle.key}
                        aria-hidden
                        className="dot-fill absolute inset-0 rounded-full bg-white"
                        style={{
                          animationDuration: `${cycle.ms}ms`,
                          animationPlayState: playing ? "running" : "paused",
                        }}
                        onAnimationEnd={playing ? advance : undefined}
                      />
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* The words: every slide's sit in the same place and cross-fade, so
          the card keeps the height of the longest and never jumps. */}
      <div className="flex min-w-0 flex-1 flex-col justify-center px-4 pb-4 pt-3.5 lg:px-7 lg:py-8">
        <SwapText
          text={slide.kicker}
          className="text-[11px] font-extrabold uppercase leading-4 tracking-[.08em] text-muted-foreground lg:text-[12px]"
        />
        <div className="mt-1 grid lg:mt-2">
          {slides.map((s, i) => {
            const active = i === index;
            return (
              <div
                key={s.artwork}
                role="group"
                aria-roledescription="slide"
                aria-hidden={!active}
                inert={!active}
                className={cn(
                  "col-start-1 row-start-1 flex flex-col items-start transition-[opacity,transform] motion-reduce:transition-none",
                  active
                    ? "translate-y-0 opacity-100 delay-[280ms] duration-[750ms] ease-[cubic-bezier(.22,1,.36,1)]"
                    : i === prev
                      ? "pointer-events-none -translate-y-2 opacity-0 duration-[420ms] ease-[cubic-bezier(.4,0,.2,1)]"
                      : "pointer-events-none translate-y-3 opacity-0 duration-0",
                )}
              >
                <h2 className="text-[21px] leading-[1.15] lg:text-[27px] lg:leading-[1.12]">{s.title}</h2>
                <p className="mb-3.5 mt-1.5 text-[13px] leading-snug text-muted-foreground lg:mb-5 lg:mt-2.5 lg:text-[15px]">
                  {s.description}
                </p>
                <Link href={s.href} className={buttonVariants({ size: "sm", className: "mt-auto gap-1 pr-2.5" })}>
                  {s.action}
                  <Icon name="chevron_right" className="text-[17px]" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
