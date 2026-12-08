"use client";

/**
 * One line of text that is longer than its space, shown whole by drifting
 * left in a slow loop, the way music players show a long song title (ported
 * from Crossed's MarqueeText). Text that fits stays still.
 *
 * Every pass starts with the text still for one second, so the beginning can
 * be read before it moves. A second copy follows a gap behind the first, so
 * the loop has no jump; it is hidden from screen readers, which read the text
 * once. The edges fade, so the text slides out of view rather than being cut
 * by the box. It only moves while on screen, and with reduced motion it stays
 * put and ends in an ellipsis.
 */

import { useEffect, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";

const SPEED = 30; // pixels per second: slow enough to read
const GAP = 40; // between the end of the text and its next copy
const PAUSE_MS = 1000; // still at the start of every pass, however long the text

function useOverflow(box: RefObject<HTMLElement | null>, text: RefObject<HTMLElement | null>, key: unknown) {
  const [shift, setShift] = useState(0);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const b = box.current;
    const t = text.current;
    if (!b || !t) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const measure = () => {
      const width = t.getBoundingClientRect().width;
      setShift(!reduce.matches && width - b.clientWidth > 1 ? Math.ceil(width) + GAP : 0);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(b);
    resize.observe(t);
    const seen = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    seen.observe(b);
    reduce.addEventListener("change", measure);
    return () => {
      resize.disconnect();
      seen.disconnect();
      reduce.removeEventListener("change", measure);
    };
  }, [box, text, key]);
  return { shift, onScreen };
}

/**
 * Runs the loop on the track: one second still, then a steady drift left by
 * one copy's width, over and over. The pause is a fixed second whatever the
 * length of the text, so it is set from the text's own width rather than as
 * a share of a stylesheet loop. It pauses while off screen.
 */
function useLoop(track: RefObject<HTMLElement | null>, shift: number, onScreen: boolean) {
  const loop = useRef<Animation | null>(null);
  useEffect(() => {
    const el = track.current;
    if (!el || !shift || typeof el.animate !== "function") return;
    const moving = (shift / SPEED) * 1000;
    const total = PAUSE_MS + moving;
    const a = el.animate(
      [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(0)", offset: PAUSE_MS / total },
        { transform: `translateX(-${shift}px)`, offset: 1 },
      ],
      { duration: total, iterations: Infinity, easing: "linear" },
    );
    loop.current = a;
    return () => {
      a.cancel();
      loop.current = null;
    };
  }, [track, shift]);
  useEffect(() => {
    const a = loop.current;
    if (!a) return;
    if (onScreen) a.play();
    else a.pause();
  }, [onScreen, shift]);
}

export function MarqueeText({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const { shift, onScreen } = useOverflow(box, text, children);
  useLoop(line, shift, onScreen);
  return (
    <span
      ref={box}
      className={cn(
        "block min-w-0 overflow-hidden whitespace-nowrap",
        shift ? "marquee-fade" : "text-ellipsis",
        className,
      )}
    >
      <span ref={line} className={shift ? "marquee-track" : undefined}>
        <span ref={text}>{children}</span>
        {shift > 0 ? (
          <span aria-hidden style={{ paddingLeft: GAP }}>
            {children}
          </span>
        ) : null}
      </span>
    </span>
  );
}
