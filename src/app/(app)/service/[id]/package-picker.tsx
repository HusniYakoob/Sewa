"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";

export interface PackageOption {
  id: string;
  tier: string;
  name: string;
  price: number;
  price_unit: string;
  description: string;
}

export function PackagePicker({
  serviceId,
  packages,
}: {
  serviceId: string;
  packages: PackageOption[];
}) {
  const t = useT();
  const standardIdx = packages.findIndex((p) => p.tier === "standard");
  const [selected, setSelected] = useState(packages[standardIdx >= 0 ? standardIdx : 0]?.id);
  const active = packages.find((p) => p.id === selected) ?? packages[0];

  return (
    <section className="mt-[22px]">
      <h2 className="mb-[11px] text-[23px]">{t.browse.packages.choose}</h2>
      <div className="grid gap-[7px]">
        {packages.map((p) => {
          const isActive = p.id === selected;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setSelected(p.id)}
              className={cn(
                "grid min-h-[57px] w-full grid-cols-[1fr_auto_auto] items-center gap-[9px] rounded-[9px] border px-2.5 py-2 text-left transition-colors",
                isActive
                  ? "border-foreground bg-surface-muted"
                  : "border-border bg-background hover:bg-formula",
              )}
            >
              <span className="min-w-0">
                <b className="block text-[15px] capitalize">{p.name}</b>
                {p.description ? (
                  <small className="block truncate text-xs text-muted-foreground">{p.description}</small>
                ) : null}
              </span>
              <b className="text-[15px]">{formatLKR(p.price)}</b>
              <span
                aria-hidden
                className={cn(
                  "h-[17px] w-[17px] rounded-full",
                  isActive ? "border-[5px] border-foreground bg-background" : "border border-border-strong",
                )}
              />
            </button>
          );
        })}
      </div>

      {active?.description ? (
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{active.description}</p>
      ) : null}

      <div className="mt-[15px] flex items-center justify-between gap-2 rounded-[11px] bg-accent p-2.5 text-accent-foreground">
        <span className="min-w-0">
          <small className="block text-xs">
            {t.browse.packages.selected} · <span className="capitalize">{active?.name}</span>
          </small>
          <strong className="block text-[17px]">{formatLKR(active?.price ?? 0)}</strong>
        </span>
        <Link
          href={`/book/${serviceId}?package=${active?.id}`}
          className="inline-flex min-h-12 flex-none items-center justify-center gap-2 rounded-[9px] bg-accent-foreground px-[17px] text-sm font-extrabold text-accent transition active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-accent"
        >
          <Icon name="arrow_forward" className="text-lg" />
          {t.browse.packages.continue}
        </Link>
      </div>
    </section>
  );
}
