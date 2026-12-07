"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

export interface PackageOption {
  id: string;
  tier: string;
  name: string;
  price: number;
  price_unit: string;
  description: string;
  delivery_days: number | null;
}

/**
 * Choose a Package: one full card per package (a radio group, so it works
 * with the keyboard and screen readers), then whatever the page passes as
 * children (the reviews), then a bar that stays above the bottom tab bar with
 * the chosen package, its price and the Continue button.
 */
export function PackagePicker({
  serviceId,
  packages,
  children,
}: {
  serviceId: string;
  packages: PackageOption[];
  children?: React.ReactNode;
}) {
  const t = useT();
  const w = t.browse.packages;
  const standardIdx = packages.findIndex((p) => p.tier === "standard");
  const [selected, setSelected] = useState(packages[standardIdx >= 0 ? standardIdx : 0]?.id);
  const active = packages.find((p) => p.id === selected) ?? packages[0];

  return (
    <>
      <section className="mt-6" aria-labelledby="choose-package">
        <h2 id="choose-package" className="mb-2.5 text-[11px] font-extrabold uppercase text-muted-foreground">
          {w.choose}
        </h2>
        <div role="radiogroup" aria-labelledby="choose-package" className="grid gap-2.5">
          {packages.map((p) => {
            const isActive = p.id === selected;
            const lines = p.description
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean);
            return (
              <label
                key={p.id}
                className={cn(
                  "block cursor-pointer rounded-xl border p-3.5 tap active:scale-[.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
                  isActive ? "border-foreground bg-surface-muted" : "border-border bg-surface hover:bg-hover",
                )}
              >
                <input
                  type="radio"
                  name="package"
                  value={p.id}
                  checked={isActive}
                  onChange={() => setSelected(p.id)}
                  className="sr-only"
                />
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className={cn(
                      "h-[22px] w-[22px] flex-none rounded-full",
                      isActive ? "border-[6px] border-foreground bg-surface" : "border-2 border-border-strong",
                    )}
                  />
                  <b className="min-w-0 flex-1 text-base capitalize">{p.name}</b>
                  <b className="flex-none text-[17px]">{formatLKR(p.price)}</b>
                </span>
                {p.delivery_days || lines.length ? (
                  <span className="mt-2 flex flex-col gap-1.5 pl-[34px]">
                    {p.delivery_days ? (
                      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                        <Icon name="schedule" className="flex-none text-[15px]" />
                        {p.delivery_days === 1
                          ? w.deliveryOne
                          : fill(w.deliveryMany, { count: p.delivery_days })}
                      </span>
                    ) : null}
                    {lines.map((line, i) => (
                      <span key={i} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
                        <Icon name="check" className="mt-px flex-none text-[15px] text-foreground" />
                        <span className="min-w-0 break-words">{line}</span>
                      </span>
                    ))}
                  </span>
                ) : null}
              </label>
            );
          })}
        </div>
      </section>

      {children}

      {/* Stays in view above the floating tab bar; at the end of the page it
          settles in place, so it never hides the last of the content. */}
      <div className="sticky bottom-[calc(80px+max(12px,env(safe-area-inset-bottom)))] z-30 mt-6">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3 pl-4 shadow-float">
          <span className="min-w-0">
            <small className="block truncate text-xs text-muted-foreground">
              {w.selected} · <span className="capitalize">{active?.name}</span>
            </small>
            <strong className="block text-[19px] leading-tight">{formatLKR(active?.price ?? 0)}</strong>
          </span>
          <Link
            href={`/book/${serviceId}?package=${active?.id}`}
            className={cn(buttonVariants({ variant: "primary" }), "flex-none")}
          >
            {w.continue}
            <Icon name="arrow_forward" className="text-lg" />
          </Link>
        </div>
      </div>
    </>
  );
}
