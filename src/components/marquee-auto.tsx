"use client";

import { useEffect } from "react";

const SPEED = 30; // pixels per second: slow enough to read
const GAP = 40; // between the end of the text and its next copy
const PAUSE_MS = 1200; // still at the start of every pass
const FADE_PX = 14; // the soft left edge while moving
const FADE_MS = 350; // how quickly that edge fades in and out
const SELECTOR = ".truncate, [data-marquee-auto]";
const BLOCKISH = new Set(["block", "inline-block", "list-item", "flow-root", "table-cell"]);

/**
 * True once React has taken the element over (hydrated or created it). Text
 * from the server is left alone until then, so the page hydrates exactly as
 * it was sent; React marks its nodes with a "__reactFiber$" key.
 */
function hydrated(el: HTMLElement) {
  for (const key in el) if (key.startsWith("__reactFiber$")) return true;
  return false;
}

type State = { anim: Animation | null; shift: number; text: string; width: number; seen: boolean };

/**
 * Long one-line text drifts left in a slow loop, the way Crossed shows long
 * names, so it can be read whole instead of ending in "...". It works on
 * every `.truncate` line in the app and the console (or any element with
 * `data-marquee-auto`); `data-no-marquee` on an element or a parent keeps it
 * still. Text that fits is left exactly as it was.
 *
 * Each pass starts with the text still and whole at its start (left-aligned
 * while it drifts, even in a centred line), with no fade on that edge. A
 * copy follows a gap behind (drawn by CSS from `data-marquee-copy`, hidden
 * from screen readers), so the loop has no jump; while the text moves the
 * left edge fades in, and the right edge always fades. It moves only while on
 * screen, and never with reduced motion. Mounted once in the root layout.
 */
export function MarqueeAuto() {
  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || typeof IntersectionObserver === "undefined") return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const states = new WeakMap<HTMLElement, State>();
    let tracked = new Set<HTMLElement>();
    const pending = new Set<HTMLElement>();
    let frame = 0;
    let rescan = false;
    let retry = 0;
    let tries = 0;

    const state = (el: HTMLElement) => {
      let s = states.get(el);
      if (!s) {
        s = { anim: null, shift: 0, text: "", width: -1, seen: true };
        states.set(el, s);
      }
      return s;
    };

    const stop = (el: HTMLElement) => {
      const s = state(el);
      s.anim?.cancel();
      s.anim = null;
      s.shift = 0;
      el.removeAttribute("data-marquee");
      el.removeAttribute("data-marquee-copy");
    };

    const update = (el: HTMLElement) => {
      const s = state(el);
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (
        !el.isConnected ||
        reduce.matches ||
        !text ||
        el.closest("[data-no-marquee]") ||
        !BLOCKISH.has(getComputedStyle(el).display)
      ) {
        stop(el);
        s.text = text;
        return;
      }
      // Measure without the copy and the drift.
      const wasOn = s.shift > 0;
      if (wasOn) {
        s.anim?.cancel();
        el.removeAttribute("data-marquee");
      }
      const style = getComputedStyle(el);
      const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const room = el.clientWidth - pad;
      // The text's own width, wherever it is aligned: centred text that
      // overflows spills out on both sides, which scrollWidth does not count.
      const range = document.createRange();
      range.selectNodeContents(el);
      const need = Math.max(range.getBoundingClientRect().width, el.scrollWidth - pad);
      s.text = text;
      s.width = el.clientWidth;
      if (room <= 0 || need - room <= 1) {
        stop(el);
        return;
      }
      const shift = Math.ceil(need) + GAP;
      el.setAttribute("data-marquee-copy", text);
      el.setAttribute("data-marquee", "");
      s.shift = shift;
      if (typeof el.animate !== "function") return;
      const moving = (shift / SPEED) * 1000;
      const total = PAUSE_MS + moving;
      const rest = PAUSE_MS / total;
      // The left fade is only there while the text moves, so the first
      // letters sit sharp and whole during the pause.
      const ease = Math.min(FADE_MS, moving / 4) / total;
      s.anim = el.animate(
        [
          { textIndent: "0px", ["--marquee-fade" as string]: "0px", offset: 0 },
          { textIndent: "0px", ["--marquee-fade" as string]: "0px", offset: rest },
          { ["--marquee-fade" as string]: `${FADE_PX}px`, offset: rest + ease },
          { ["--marquee-fade" as string]: `${FADE_PX}px`, offset: 1 - ease },
          { textIndent: `-${shift}px`, ["--marquee-fade" as string]: "0px", offset: 1 },
        ],
        { duration: total, iterations: Infinity, easing: "linear" },
      );
      if (!s.seen) s.anim.pause();
    };

    const resize = new ResizeObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        const s = state(el);
        // Only a real change of width: the copy never changes the box.
        if (Math.abs(el.clientWidth - s.width) > 0.5) schedule(el);
      }
    });
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const s = state(e.target as HTMLElement);
        s.seen = e.isIntersecting;
        if (s.anim) {
          if (e.isIntersecting) s.anim.play();
          else s.anim.pause();
        }
      }
    });

    const flush = () => {
      frame = 0;
      if (rescan) {
        rescan = false;
        const found = Array.from(document.querySelectorAll<HTMLElement>(SELECTOR));
        const now = new Set(found.filter(hydrated));
        // Some text is not hydrated yet: look again shortly.
        if (now.size < found.length && !retry && tries < 40) {
          tries += 1;
          retry = window.setTimeout(() => {
            retry = 0;
            schedule();
          }, 300);
        }
        for (const el of tracked) {
          if (!now.has(el)) {
            stop(el);
            resize.unobserve(el);
            seen.unobserve(el);
          }
        }
        for (const el of now) {
          if (!tracked.has(el)) {
            resize.observe(el);
            seen.observe(el);
            pending.add(el);
          } else if (((el.textContent ?? "").replace(/\s+/g, " ").trim()) !== state(el).text) {
            pending.add(el);
          }
        }
        tracked = now;
      }
      const list = Array.from(pending);
      pending.clear();
      list.forEach(update);
    };
    function schedule(el?: HTMLElement) {
      if (el) pending.add(el);
      else rescan = true;
      if (!frame) frame = requestAnimationFrame(flush);
    }

    const changes = new MutationObserver((records) => {
      // Our own attributes are not watched, so this is the page changing.
      if (records.length) {
        tries = 0;
        schedule();
      }
    });
    changes.observe(document.body, { childList: true, subtree: true, characterData: true });

    const onMotion = () => tracked.forEach((el) => schedule(el));
    reduce.addEventListener("change", onMotion);
    // Fonts can change widths once they load.
    document.fonts?.ready.then(() => tracked.forEach((el) => schedule(el)));
    schedule();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      if (retry) clearTimeout(retry);
      changes.disconnect();
      resize.disconnect();
      seen.disconnect();
      reduce.removeEventListener("change", onMotion);
      tracked.forEach(stop);
    };
  }, []);
  return null;
}
