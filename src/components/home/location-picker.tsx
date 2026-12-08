"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { IconInput } from "@/components/ui/input";
import { MarqueeText } from "@/components/ui/marquee-text";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { AREAS, AREA_COOKIE, areaById, normaliseArea } from "./areas";

const YEAR = 60 * 60 * 24 * 365;
const CLOSE_MS = 220;

function saveArea(id: string | null) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = id
    ? `${AREA_COOKIE}=${encodeURIComponent(id)}; Max-Age=${YEAR}; Path=/; SameSite=Lax${secure}`
    : `${AREA_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
}

/** Stops the page behind the sheet from scrolling; returns the undo. */
function lockScroll(): () => void {
  const body = document.body;
  const before = body.style.overflow;
  body.style.overflow = "hidden";
  return () => {
    body.style.overflow = before;
  };
}

/**
 * The Location pill on Home: a small "Location" label over the chosen area
 * (a long name drifts like Crossed's), opening a chooser of Sri Lankan
 * service areas with a search field. A bottom sheet on a phone, a popover on
 * a bigger screen. The choice is kept for a year in the `sewa-area` cookie,
 * and Home then shows ads from that area first.
 */
export function LocationPicker({ areaId, className }: { areaId: string | null; className?: string }) {
  const t = useT();
  const th = t.browse.home;
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [chosen, setChosen] = useState<string | null>(areaId);
  const [seenProp, setSeenProp] = useState(areaId);
  // The server's value wins when it changes (another tab, a refresh).
  if (seenProp !== areaId) {
    setSeenProp(areaId);
    setChosen(areaId);
  }
  const [mode, setMode] = useState<"closed" | "sheet" | "popover">("closed");
  const [closing, setClosing] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const current = areaById(chosen);
  const currentName = current?.name ?? th.allAreas;

  const results = useMemo(() => {
    const q = normaliseArea(query);
    return q ? AREAS.filter((a) => normaliseArea(a.name).includes(q)) : AREAS;
  }, [query]);
  const showAll = !query || normaliseArea(th.allAreas).includes(normaliseArea(query));

  function open() {
    setQuery("");
    setClosing(false);
    setMode(matchMedia("(min-width: 640px)").matches ? "popover" : "sheet");
  }

  function close(returnFocus = true) {
    if (mode === "closed") return;
    const done = () => {
      setMode("closed");
      setClosing(false);
      if (returnFocus) button.current?.focus();
    };
    if (mode === "sheet" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setClosing(true);
      setTimeout(done, CLOSE_MS);
    } else done();
  }

  function choose(id: string | null) {
    setChosen(id);
    saveArea(id);
    close();
    startTransition(() => router.refresh());
  }

  // Escape closes; a click outside closes the popover; the page behind the
  // sheet does not scroll.
  useEffect(() => {
    if (mode === "closed") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onDown = (e: PointerEvent) => {
      if (mode === "popover" && box.current && !box.current.contains(e.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    const unlock = mode === "sheet" ? lockScroll() : null;
    // The search field gets the focus on a computer; on a phone the sheet
    // does, so the keyboard does not cover the list before it is wanted.
    if (mode === "popover") panel.current?.querySelector("input")?.focus();
    else panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
      unlock?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const option = (id: string | null, name: string, icon: string) => {
    const selected = chosen === id;
    return (
      <li key={id ?? "all"}>
        <button
          type="button"
          onClick={() => choose(id)}
          aria-current={selected ? "true" : undefined}
          className={cn(
            "flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm hover:bg-surface-muted tap",
            selected ? "font-extrabold" : "font-semibold",
          )}
        >
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface-muted">
            <Icon name={icon} className="text-[16px]" />
          </span>
          <span className="min-w-0 flex-1">{name}</span>
          {selected ? <Icon name="check" className="flex-none text-[18px]" /> : null}
        </button>
      </li>
    );
  };

  const chooser = (
    <>
      <div className="px-4 pb-2 pt-1 sm:px-3 sm:pt-3">
        <IconInput
          icon="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={th.searchAreas}
          aria-label={th.searchAreas}
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 sm:px-1.5 sm:pb-1.5">
        {showAll ? option(null, th.allAreas, "language") : null}
        {results.map((a) => option(a.id, a.name, "location_on"))}
        {!showAll && results.length === 0 ? (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">{th.noAreas}</li>
        ) : null}
      </ul>
    </>
  );

  return (
    <div ref={box} className={cn("relative min-w-0", className)}>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={mode !== "closed"}
        onClick={() => (mode === "closed" ? open() : close())}
        className="inline-flex h-11 max-w-full items-center gap-1.5 rounded-full bg-surface-muted pl-4 pr-3 text-left hover:bg-hover tap active:scale-[.98]"
      >
        <span className="flex min-w-0 flex-col justify-center">
          <span className="text-[10px] font-bold leading-3 text-muted-foreground">{th.location}</span>
          <MarqueeText className="text-[13px] font-extrabold leading-[18px]">{currentName}</MarqueeText>
        </span>
        <Icon
          name="expand_more"
          className={cn(
            "mt-2.5 flex-none text-[16px] transition-transform duration-200",
            mode !== "closed" && !closing && "rotate-180",
          )}
        />
      </button>

      {mode === "popover" ? (
        <div
          ref={panel}
          role="dialog"
          aria-label={th.chooseArea}
          className="fade-in absolute left-0 top-[calc(100%+8px)] z-50 flex max-h-[440px] w-[340px] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-float"
        >
          {chooser}
        </div>
      ) : null}

      {mode === "sheet"
        ? createPortal(
            <>
              <div
                aria-hidden
                onClick={() => close(false)}
                className={cn("fixed inset-0 z-[60] bg-black/45", closing ? "fade-out" : "backdrop-in")}
              />
              <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby="area-chooser-title"
                tabIndex={-1}
                className={cn(
                  "fixed inset-x-0 bottom-0 z-[61] flex h-[78dvh] flex-col rounded-t-2xl border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-float outline-none",
                  closing ? "sheet-out" : "sheet-in",
                )}
              >
                <span aria-hidden className="mx-auto mt-2 h-1 w-10 flex-none rounded-full bg-border-strong" />
                <div className="flex items-start gap-3 px-4 pb-3 pt-3">
                  <div className="min-w-0 flex-1">
                    <h2 id="area-chooser-title" className="text-[20px]">
                      {th.chooseArea}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">{th.chooseAreaBody}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => close()}
                    aria-label={th.closeChooser}
                    className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-surface-muted hover:bg-hover tap active:scale-95"
                  >
                    <Icon name="close" className="text-[18px]" />
                  </button>
                </div>
                {chooser}
              </div>
            </>,
            document.body,
          )
        : null}
    </div>
  );
}
