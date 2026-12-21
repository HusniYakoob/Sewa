"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { animate, useMotionValue, useReducedMotion } from "framer-motion";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Logo } from "@/components/brand/logo";
import { toast } from "@/components/ui/toast";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";

export type ShareCardData = {
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  verified: boolean;
  isPro: boolean;
  rating: number;
  reviews: number;
  jobs: number;
  areas: string[];
  since: number;
  /** Shown at the foot of the card, without https:// */
};

/**
 * The seller's share card, a two-sided card like a business card. It turns
 * one full turn when it appears (2 seconds, easing out, so the Sewa back
 * shows on the way round), then tilts in 3D toward the pointer or finger.
 * Reduced motion: no turn and no tilt.
 */
export function ShareCard({
  data,
  spin = true,
}: {
  data: ShareCardData;
  spin?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const bounds = useRef<DOMRect | null>(null);
  const turn = useMotionValue(0);
  const still = useReducedMotion();
  const [turned, setTurned] = useState(false);
  // Tilting starts once the opening turn is over (or straight away without one).
  const ready = turned || !spin || Boolean(still);

  useEffect(() => {
    if (!spin || still) return;
    const el = ref.current;
    const stop = turn.on("change", (v) =>
      el?.style.setProperty("--spin", `${v}deg`),
    );
    // A fresh page load shows the launch splash for about 2.3 seconds
    // (launch-splash in globals.css), so the turn waits until it has gone;
    // opened from inside the app, it starts almost at once.
    const delay = Math.max(0.3, 2.7 - performance.now() / 1000);
    const controls = animate(turn, 360, {
      delay,
      duration: 2.8,
      ease: [0.45, 0, 0.2, 1],
      onComplete: () => setTurned(true),
    });
    return () => {
      controls.stop();
      stop();
    };
  }, [spin, still, turn]);

  const tilt = (x: number, y: number) => {
    if (still || !ready) return;
    const el = ref.current;
    const b = bounds.current ?? el?.getBoundingClientRect();
    if (!el || !b) return;
    el.style.setProperty("--ry", `${((x - b.left) / b.width - 0.5) * 18}deg`);
    el.style.setProperty("--rx", `${(0.5 - (y - b.top) / b.height) * 18}deg`);
  };
  const reset = () => {
    bounds.current = null;
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };

  return (
    <div
      className="mx-auto w-full max-w-[340px]"
      style={{ perspective: "1100px" }}
    >
      <div
        ref={ref}
        onPointerEnter={(e) => {
          bounds.current = e.currentTarget.getBoundingClientRect();
        }}
        onPointerMove={(e) => tilt(e.clientX, e.clientY)}
        onPointerLeave={reset}
        onPointerUp={(e) => e.pointerType !== "mouse" && reset()}
        className="relative touch-pan-y"
        style={{
          transformStyle: "preserve-3d",
          transform:
            "rotateX(var(--rx,0deg)) rotateY(calc(var(--spin,0deg) + var(--ry,0deg)))",
          transition: ready ? "transform 0.15s ease-out" : "none",
        }}
      >
        <CardFront data={data} />
        {/* The back, seen on the way round */}
        <div
          aria-hidden
          className="card-texture absolute inset-0 flex items-center justify-center rounded-[22px] border border-border p-3"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <div className="texture-plate flex h-full w-full items-center justify-center rounded-[16px]">
            <Logo size={34} />
          </div>
        </div>
      </div>
    </div>
  );
}

function CardFront({ data }: { data: ShareCardData }) {
  const t = useT();
  const c = t.sp.card;
  const shown = data.areas.slice(0, 2);
  const more = data.areas.length - shown.length;
  return (
    <div
      className="card-texture rounded-[22px] border border-border p-2.5 shadow-float"
      style={{ backfaceVisibility: "hidden" }}
    >
      <div className="texture-plate flex flex-col items-center rounded-[16px] px-5 pb-4 pt-5 text-center">
        <div className="flex w-full items-center justify-between">
          <Logo size={15} />
          {data.isPro ? (
            <span className="rounded-full bg-control px-2 py-0.5 text-[10px] font-extrabold text-control-foreground">
              Pro
            </span>
          ) : (
            <span className="text-[11px] font-extrabold text-muted-foreground">
              {fill(c.since, { year: data.since })}
            </span>
          )}
        </div>
        <Avatar
          avatarUrl={data.avatarUrl}
          name={data.name}
          className="mt-4 h-[92px] w-[92px] text-[28px] ring-4 ring-surface"
        />
        <p className="mt-3 flex max-w-full items-center justify-center gap-1.5">
          <span
            className="font-title truncate text-[22px] leading-tight"
            data-no-marquee
          >
            {data.name}
          </span>
          {data.verified ? (
            <Icon
              name="verified"
              label={c.verified}
              className="flex-none text-[18px] text-success"
            />
          ) : null}
        </p>
        {data.headline ? (
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
            {data.headline}
          </p>
        ) : null}

        {shown.length ? (
          <ul
            className="mt-3 flex max-w-full flex-wrap justify-center gap-1.5"
            aria-label={c.areas}
          >
            {shown.map((a) => (
              <li
                key={a}
                className="inline-flex max-w-[140px] items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-extrabold"
              >
                <Icon name="location_on" className="flex-none text-[12px]" />
                <span className="truncate" data-no-marquee>
                  {a}
                </span>
              </li>
            ))}
            {more > 0 ? (
              <li className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-extrabold">
                +{more}
              </li>
            ) : null}
          </ul>
        ) : null}

        <dl className="mt-4 grid w-full grid-cols-3 divide-x divide-border rounded-xl border border-border bg-surface">
          <div className="px-1 py-2">
            <dt className="text-[10px] font-extrabold uppercase text-muted-foreground">
              {c.rating}
            </dt>
            <dd className="mt-0.5 flex items-center justify-center gap-0.5 text-[15px] font-extrabold">
              {data.reviews > 0 ? (
                <>
                  <Icon name="star" filled className="star-on text-[13px]" />
                  {data.rating.toFixed(1)}
                </>
              ) : (
                c.newSeller
              )}
            </dd>
          </div>
          <div className="px-1 py-2">
            <dt className="text-[10px] font-extrabold uppercase text-muted-foreground">
              {c.reviews}
            </dt>
            <dd className="mt-0.5 text-[15px] font-extrabold">
              {data.reviews}
            </dd>
          </div>
          <div className="px-1 py-2">
            <dt className="text-[10px] font-extrabold uppercase text-muted-foreground">
              {c.jobs}
            </dt>
            <dd className="mt-0.5 text-[15px] font-extrabold">{data.jobs}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

const noop = () => () => {};

/** Share (the phone's share sheet where there is one) and Copy Link. */
export function ShareButtons({
  url,
  title,
  className,
}: {
  url: string;
  title: string;
  className?: string;
}) {
  const t = useT();
  const h = t.sp.hub;
  // The phone's share sheet, where the browser has one (false while rendering on the server).
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(h.copied);
    } catch {
      window.prompt(h.copy, url);
    }
  };
  return (
    <div
      className={cn(
        "grid gap-2",
        canShare ? "grid-cols-2" : "grid-cols-1",
        className,
      )}
    >
      {canShare ? (
        <button
          type="button"
          onClick={() => navigator.share({ title, url }).catch(() => undefined)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-control px-4 text-sm font-extrabold text-control-foreground hover:opacity-95"
        >
          <Icon name="share" className="text-[17px]" />
          {h.share}
        </button>
      ) : null}
      <button
        type="button"
        onClick={copy}
        className={cn(
          "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-extrabold",
          "border border-border-strong bg-transparent hover:bg-hover",
        )}
      >
        <Icon name="content_copy" className="text-[17px]" />
        {h.copy}
      </button>
    </div>
  );
}
