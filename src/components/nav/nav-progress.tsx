"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

/** Starts the top bar by hand, for code that moves on with router.push. */
export function startNavProgress() {
  window.dispatchEvent(new Event("sewa:nav-start"));
}

function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [phase, setPhase] = useState<"idle" | "run" | "end">("idle");
  const where = useRef("");

  // The new page is on screen: fill the bar, then fade it out (0.18s fill,
  // 0.25s fade; see globals.css).
  useEffect(() => {
    const here = `${pathname}?${search}`;
    if (where.current && where.current !== here) {
      setPhase((p) => (p === "run" ? "end" : p));
    }
    where.current = here;
  }, [pathname, search]);

  useEffect(() => {
    if (phase !== "end") return;
    const t = setTimeout(() => setPhase("idle"), 460);
    return () => clearTimeout(t);
  }, [phase]);

  // A tap on a link to another page of Sewa starts the bar. Capture phase,
  // because Next's links stop the browser's own navigation.
  useEffect(() => {
    const start = () => setPhase("run");
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("sewa:nav-start", start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("sewa:nav-start", start);
    };
  }, []);

  if (phase === "idle") return null;
  // Wise-style: a rounded strip inside the page margins, an off-tone track,
  // and the lime fill growing from left to right.
  return (
    <div
      aria-hidden
      className={cn(
        "nav-progress pointer-events-none fixed inset-x-5 z-[100] h-1 overflow-hidden rounded-full bg-hover",
        phase === "end" && "nav-progress-done",
      )}
    >
      <div className={phase === "run" ? "nav-progress-run h-full rounded-full bg-brand" : "nav-progress-end h-full rounded-full bg-brand"} />
    </div>
  );
}

/**
 * NavProgress: a thin rounded bar at the top that runs from the moment a link
 * is tapped until the next page is on screen, so a slow page never looks
 * frozen. It waits a tenth of a second first, so instant pages show nothing.
 */
export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
