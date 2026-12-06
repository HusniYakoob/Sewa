"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

/** A PIN the buyer reveals and reads out to the provider. */
export function RevealPin({ label, pin }: { label: string; pin: string }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const digits = (shown ? pin : "000000").split("");
  return (
    <button
      type="button"
      onClick={() => setShown((s) => !s)}
      className="block w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      aria-label={fill(shown ? t.booking.pin.hide : t.booking.pin.reveal, { label })}
    >
      <span className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">
          {label}
        </span>
        <span className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-[9px] bg-surface-muted">
          <Icon name={shown ? "visibility_off" : "visibility"} className="text-lg" />
        </span>
      </span>
      <span className="mt-1 grid grid-cols-6 gap-1.5">
        {shown ? <span className="sr-only">{pin.split("").join(" ")}</span> : null}
        {digits.map((d, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="grid min-h-[46px] place-items-center rounded-[7px] bg-surface-muted text-xl font-extrabold tabular-nums"
          >
            <span className={cn("transition", !shown && "select-none blur-sm")}>{d}</span>
          </span>
        ))}
      </span>
    </button>
  );
}
