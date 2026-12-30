"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { IconInput } from "@/components/ui/input";
import { useLocale, useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { districtName, placeName, type PlaceOption } from "@/lib/place-names";
import { cn } from "@/lib/utils";
import { getCurrentPosition } from "@/lib/native";

const CLOSE_MS = 220;
const DEBOUNCE_MS = 180;

/** Answers already fetched in this tab, by folded query ("" is the popular list). */
const answers = new Map<string, PlaceOption[]>();

const keyOf = (q: string) => q.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);

async function fetchPlaces(key: string, signal: AbortSignal): Promise<PlaceOption[]> {
  const hit = answers.get(key);
  if (hit) return hit;
  const res = await fetch(`/api/places?q=${encodeURIComponent(key)}`, { signal });
  if (!res.ok) throw new Error(`places ${res.status}`);
  const body = (await res.json()) as { places?: PlaceOption[] };
  const list = Array.isArray(body.places) ? body.places : [];
  answers.set(key, list);
  return list;
}

type Geo = "idle" | "locating" | "denied" | "unavailable" | "outside";

/** Asks the browser for the position (only now, after a tap) and the server for the nearest place. */
function findNearest(): Promise<PlaceOption | Exclude<Geo, "idle" | "locating">> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve("unavailable");
    getCurrentPosition(
      async (pos) => {
        // About 1 km is close enough to name the place, and the precise
        // point never leaves the device.
        const lat = Math.round(pos.coords.latitude * 100) / 100;
        const lng = Math.round(pos.coords.longitude * 100) / 100;
        try {
          const res = await fetch(`/api/places/nearest?lat=${lat}&lng=${lng}`, { cache: "no-store" });
          if (res.status === 400) return resolve("outside");
          if (!res.ok) return resolve("unavailable");
          const body = (await res.json()) as { place?: PlaceOption | null };
          resolve(body.place ?? "outside");
        } catch {
          resolve("unavailable");
        }
      },
      (err) => resolve(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 },
    );
  });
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

/** One row of the chooser: a round icon, the name and a small line under it. */
function Row({
  icon,
  name,
  sub,
  selected,
  busy,
  onClick,
}: {
  icon: string;
  name: string;
  sub?: string;
  selected?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={selected ? "true" : undefined}
        aria-busy={busy || undefined}
        className={cn(
          "flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-surface-muted tap",
          selected ? "font-extrabold" : "font-semibold",
        )}
      >
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface-muted">
          <Icon name={busy ? "autorenew" : icon} className={cn("text-[16px]", busy && "motion-safe:animate-spin")} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words leading-5">{name}</span>
          {sub ? <span className="block text-xs font-medium leading-4 text-muted-foreground">{sub}</span> : null}
        </span>
        {selected ? <Icon name="check" className="flex-none text-[18px]" /> : null}
      </button>
    </li>
  );
}

export type ChooserTrigger = {
  ref: RefObject<HTMLButtonElement | null>;
  /** True while the chooser is open (and not closing). */
  open: boolean;
  toggle: () => void;
};

/**
 * Chooses a Sri Lankan place: a search field that asks the server as you
 * type, Use My Location (the browser asks for permission only when it is
 * tapped), All of Sri Lanka when `allowAll`, and popular places before
 * anything is typed. A bottom sheet on a phone, a popover on a bigger
 * screen. Used by the buyer's Location pill and the seller's ad area.
 */
export function PlaceChooser({
  selectedIds,
  onChoose,
  allowAll = false,
  title,
  body,
  trigger,
  className,
  popoverClassName,
}: {
  /** Places to mark as chosen (null: All of Sri Lanka). */
  selectedIds: (string | null)[];
  onChoose: (place: PlaceOption | null) => void;
  allowAll?: boolean;
  title: string;
  body?: string;
  trigger: (t: ChooserTrigger) => ReactNode;
  className?: string;
  popoverClassName?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const tp = t.browse.places;
  const th = t.browse.home;
  const [mode, setMode] = useState<"closed" | "sheet" | "popover">("closed");
  const [closing, setClosing] = useState(false);
  // The popover opens upwards when there is no room for it below the button.
  const [up, setUp] = useState(false);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<{ key: string; list: PlaceOption[] } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [geo, setGeo] = useState<Geo>("idle");
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const key = keyOf(query);
  const loading = mode !== "closed" && answer?.key !== key && failed !== key;
  const list = answer?.list ?? [];

  function open() {
    setQuery("");
    setGeo("idle");
    setClosing(false);
    const r = button.current?.getBoundingClientRect();
    setUp(Boolean(r && innerHeight - r.bottom < 480 && r.top > innerHeight - r.bottom));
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

  function choose(place: PlaceOption | null) {
    onChoose(place);
    close();
  }

  async function useMyLocation() {
    if (geo === "locating") return;
    setGeo("locating");
    const found = await findNearest();
    if (typeof found === "string") setGeo(found);
    else {
      setGeo("idle");
      choose(found);
    }
  }

  // Ask the server as the search changes (a short pause first while typing).
  useEffect(() => {
    if (mode === "closed") return;
    const ctrl = new AbortController();
    const timer = setTimeout(
      () => {
        fetchPlaces(key, ctrl.signal).then(
          (found) => setAnswer({ key, list: found }),
          () => {
            if (!ctrl.signal.aborted) setFailed(key);
          },
        );
      },
      answers.has(key) || !key ? 0 : DEBOUNCE_MS,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key, mode]);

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

  const geoMessage = geo === "denied" ? tp.denied : geo === "unavailable" ? tp.unavailable : geo === "outside" ? tp.outside : null;
  const showAll = allowAll && (!key || keyOf(th.allAreas).includes(key));
  const heading = key ? tp.results : tp.popular;

  const chooser = (
    <>
      <div className="px-4 pb-2 pt-1 sm:px-3 sm:pt-3">
        <IconInput
          icon="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tp.search}
          aria-label={tp.search}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={60}
          onKeyDown={(e) => {
            // Enter picks the first match (and never sends a form around the chooser).
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (!loading && answer && list[0]) choose(list[0]);
          }}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 sm:px-1.5">
        <ul>
          <Row
            icon="my_location"
            name={geo === "locating" ? tp.locating : tp.useMyLocation}
            sub={tp.useMyLocationBody}
            busy={geo === "locating"}
            onClick={useMyLocation}
          />
          {geoMessage ? (
            <li role="alert" className="mx-2.5 mb-1 flex items-start gap-2 rounded-lg bg-surface-muted px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              <Icon name="info" className="mt-px flex-none text-[14px]" />
              {geoMessage}
            </li>
          ) : null}
          {showAll ? (
            <Row
              icon="language"
              name={th.allAreas}
              sub={tp.allBody}
              selected={selectedIds.includes(null)}
              onClick={() => choose(null)}
            />
          ) : null}
        </ul>
        <p
          aria-live="polite"
          className="flex min-h-8 items-center gap-1.5 px-2.5 pt-2 text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground"
        >
          {loading && list.length === 0 ? tp.searching : heading}
          {loading ? <Icon name="autorenew" className="text-[12px] motion-safe:animate-spin" /> : null}
        </p>
        <ul className={cn("transition-opacity duration-150", loading && answer && "opacity-60")}>
          {(answer ? list : []).map((p) => (
            <Row
              key={p.id}
              icon="location_on"
              name={placeName(p, locale)}
              sub={fill(tp.district, { district: districtName(p, locale) })}
              selected={selectedIds.includes(p.id)}
              onClick={() => choose(p)}
            />
          ))}
        </ul>
        {!loading && failed === key ? (
          <p role="status" className="flex items-center justify-center gap-1.5 px-3 py-6 text-center text-sm text-muted-foreground">
            <Icon name="error" className="flex-none text-[16px]" />
            {tp.loadError}
          </p>
        ) : !loading && answer && list.length === 0 ? (
          <p role="status" className="flex items-center justify-center gap-1.5 px-3 py-6 text-center text-sm text-muted-foreground">
            <Icon name="location_on" className="flex-none text-[16px]" />
            {tp.noPlaces}
          </p>
        ) : null}
        <p className="px-2.5 pb-2 pt-3 text-[11px] text-muted-foreground">
          <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
            {tp.credit}
          </a>
          {" · "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-2 hover:underline"
          >
            CC BY 4.0
          </a>
        </p>
      </div>
    </>
  );

  return (
    <div ref={box} className={cn("relative min-w-0", className)}>
      {trigger({ ref: button, open: mode !== "closed" && !closing, toggle: () => (mode === "closed" ? open() : close()) })}

      {mode === "popover" ? (
        <div
          ref={panel}
          role="dialog"
          aria-label={title}
          className={cn(
            "fade-in absolute left-0 z-50 flex max-h-[460px] w-[340px] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-float",
            up ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+8px)]",
            popoverClassName,
          )}
        >
          <div className="flex min-h-10 items-center px-3 pb-1 pt-2 text-sm font-bold">
            {title}
          </div>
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
                aria-labelledby={titleId}
                tabIndex={-1}
                className={cn(
                  "fixed inset-x-0 bottom-0 z-[61] flex h-[78dvh] flex-col rounded-t-2xl border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-float outline-none",
                  closing ? "sheet-out" : "sheet-in",
                )}
              >
                <span aria-hidden className="mx-auto mt-2 h-1 w-10 flex-none rounded-full bg-border-strong" />
                <div className="flex items-start gap-3 px-4 pb-3 pt-3">
                  <div className="min-w-0 flex-1">
                    <h2 id={titleId} className="text-[20px]">
                      {title}
                    </h2>
                    {body ? <p className="mt-0.5 text-[13px] text-muted-foreground">{body}</p> : null}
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
