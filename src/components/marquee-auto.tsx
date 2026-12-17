"use client";

import { useEffect } from "react";

const SPEED = 30; // pixels per second: slow enough to read
const PAUSE_MS = 1500; // still at the start of every pass
const HOLD_MS = 1200; // still at the end, so the last words can be read
const SWAP_MS = 220; // fading out at the end, and in again at the start
const END_PX = 18; // the soft right edge: the last letter stops clear of it
const FADE_PX = 14; // the soft left edge while moved
const FADE_MS = 350; // how quickly that edge fades in and out
const SELECTOR = ".truncate, [data-marquee-auto]";
const BLOCKISH = new Set(["block", "inline-block", "list-item", "flow-root", "table-cell"]);
/** Lines inside one of these move together: the name and headline on a card. */
const GROUP = "[data-marquee-group], a, button, li, article, section, header, dialog, label";

/**
 * True once React has taken the element over (hydrated or created it). Text
 * from the server is left alone until then, so the page hydrates exactly as
 * it was sent; React marks its nodes with a "__reactFiber$" key.
 */
function hydrated(el: HTMLElement) {
  for (const key in el) if (key.startsWith("__reactFiber$")) return true;
  return false;
}

type State = {
  anim: Animation | null;
  /** How far the text moves to show its end. 0 when it fits. */
  shift: number;
  /** The pass length the running animation was made for. */
  total: number;
  text: string;
  width: number;
  seen: boolean;
  group: Element | null;
};

/**
 * Long one-line text drifts left so it can be read whole instead of ending in
 * "...". It works on every `.truncate` line in the app and the console (or
 * any element with `data-marquee-auto`); `data-no-marquee` on an element or a
 * parent keeps it still. Text that fits is left exactly as it was.
 *
 * Each pass: the text rests at its start, drifts left until its last letter
 * shows, rests there, then fades out and back in at its start. Nothing is
 * copied or added to the line, so its start is always exactly where it was
 * laid out, icons and bold parts included. While moved, the left edge fades;
 * the right edge always does.
 *
 * Lines in the same card, row or button move as one: they share one clock,
 * start together, wait at their ends for the longest, and fade back
 * together, so a name and the line under it never drift out of step. It
 * moves only while on screen, and never with reduced motion. Mounted once in
 * the root layout.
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
        s = { anim: null, shift: 0, total: 0, text: "", width: -1, seen: true, group: null };
        states.set(el, s);
      }
      return s;
    };

    const stop = (el: HTMLElement) => {
      const s = state(el);
      s.anim?.cancel();
      s.anim = null;
      s.shift = 0;
      s.total = 0;
      el.removeAttribute("data-marquee");
    };

    /** Measure one line and mark it to move (or not); the animation comes later. */
    const measure = (el: HTMLElement) => {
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
      s.anim?.cancel();
      s.anim = null;
      s.total = 0;
      el.removeAttribute("data-marquee");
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
      s.group = el.parentElement?.closest(GROUP) ?? null;
      if (room <= 0 || need - room <= 1) {
        stop(el);
        return;
      }
      // Move just far enough for the last letter to clear the right fade.
      el.setAttribute("data-marquee", "");
      s.shift = Math.ceil(need - room + END_PX);
    };

    const moveMs = (s: State) => (s.shift / SPEED) * 1000;

    /**
     * Start the lines of one group on a shared clock: still at the start for
     * the pause, each drifts until its end shows, all wait at their ends
     * until the longest has arrived and been read, then fade out together and
     * come back in at their exact starting place. No copy of the text is
     * drawn, so a line with an icon or a bold part rests exactly as laid out.
     */
    const arrange = (members: HTMLElement[]) => {
      const live = members.filter((el) => el.isConnected && state(el).shift > 0);
      if (!live.length) return;
      const longest = Math.max(...live.map((el) => moveMs(state(el))));
      const total = PAUSE_MS + longest + HOLD_MS + SWAP_MS * 2;
      const anims: Animation[] = [];
      for (const el of live) {
        const s = state(el);
        s.anim?.cancel();
        s.anim = null;
        s.total = total;
        if (typeof el.animate !== "function") continue;
        const moving = moveMs(s);
        const at = (ms: number) => ms / total;
        const ease = Math.min(FADE_MS, moving / 4);
        const out = PAUSE_MS + longest + HOLD_MS;
        const fade = "--marquee-fade";
        const end = `-${s.shift}px`;
        const frames: Keyframe[] = [
          { textIndent: "0px", [fade]: "0px", "--marquee-alpha": "1", offset: 0 },
          { textIndent: "0px", [fade]: "0px", "--marquee-alpha": "1", offset: at(PAUSE_MS) },
          { [fade]: `${FADE_PX}px`, offset: at(PAUSE_MS + ease) },
          { textIndent: end, "--marquee-alpha": "1", offset: at(PAUSE_MS + moving) },
          { textIndent: end, [fade]: `${FADE_PX}px`, "--marquee-alpha": "1", offset: at(out) },
          { textIndent: end, [fade]: `${FADE_PX}px`, "--marquee-alpha": "0", offset: at(out + SWAP_MS) },
          { textIndent: "0px", [fade]: "0px", "--marquee-alpha": "0", offset: at(out + SWAP_MS) + 1e-6 },
          { textIndent: "0px", [fade]: "0px", "--marquee-alpha": "1", offset: 1 },
        ];
        s.anim = el.animate(frames, { duration: total, iterations: Infinity, easing: "linear" });
        anims.push(s.anim);
      }
      // One clock for the group.
      const now = document.timeline.currentTime;
      if (now !== null) for (const a of anims) a.startTime = now;
      for (const el of live) {
        const s = state(el);
        if (!s.seen) s.anim?.pause();
      }
    };

    const update = (list: HTMLElement[]) => {
      list.forEach(measure);
      // Every group a change touched starts again together.
      const touched = new Set<Element>(list.map((el) => state(el).group ?? el));
      const groups = new Map<Element, HTMLElement[]>();
      for (const el of tracked) {
        const key = state(el).group ?? el;
        if (!touched.has(key) || state(el).shift <= 0) continue;
        const g = groups.get(key);
        if (g) g.push(el);
        else groups.set(key, [el]);
      }
      groups.forEach(arrange);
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
        const el = e.target as HTMLElement;
        const s = state(el);
        s.seen = e.isIntersecting;
        if (!s.anim) continue;
        if (!e.isIntersecting) {
          s.anim.pause();
          continue;
        }
        // Back on screen: rejoin the group's clock if another line is running.
        if (s.group) {
          for (const other of tracked) {
            const o = state(other);
            if (other !== el && o.group === s.group && o.anim?.playState === "running") {
              s.anim.currentTime = o.anim.currentTime;
              break;
            }
          }
        }
        s.anim.play();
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
          } else if ((el.textContent ?? "").replace(/\s+/g, " ").trim() !== state(el).text) {
            pending.add(el);
          }
        }
        tracked = now;
      }
      const list = Array.from(pending);
      pending.clear();
      if (list.length) update(list);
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
