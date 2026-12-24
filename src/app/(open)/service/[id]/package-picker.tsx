"use client";

import { StateNote } from "@/components/ui/state-artwork";
import { createContext, useContext, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { buttonVariants } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill, hoursLabel } from "@/i18n/format";
import { signInHref, useGuest } from "@/components/nav/guest";
import { MarqueeText } from "@/components/ui/marquee-text";

export interface PackageOption {
  id: string;
  tier: string;
  name: string;
  price: number;
  price_unit: string;
  description: string;
  delivery_days: number | null;
}

type Choice = {
  serviceId: string;
  /** Hourly ads: the shortest booking; null for an ad priced by the job. */
  minHours: number | null;
  packages: PackageOption[];
  selected: string | undefined;
  setSelected: (id: string) => void;
  active: PackageOption | undefined;
};

const ChoiceContext = createContext<Choice | null>(null);

function useChoice(): Choice {
  const choice = useContext(ChoiceContext);
  if (!choice) throw new Error("PackagePicker and BookingCard need a PackageChoice around them.");
  return choice;
}

/** Where Continue goes: booking, or for a visitor Sign In first and then booking. */
function useBookHref(): { guest: boolean; bookHref: string } {
  const { serviceId, active } = useChoice();
  const guest = useGuest();
  const book = `/book/${serviceId}?package=${active?.id}`;
  return { guest, bookHref: guest ? signInHref(book) : book };
}

/**
 * Holds the chosen package for the page, so the phone list (PackagePicker)
 * and the computer booking card (BookingCard) always show the same choice.
 * Standard is chosen first when the seller has one.
 */
export function PackageChoice({
  serviceId,
  minHours = null,
  packages,
  children,
}: {
  serviceId: string;
  minHours?: number | null;
  packages: PackageOption[];
  children: React.ReactNode;
}) {
  const standardIdx = packages.findIndex((p) => p.tier === "standard");
  const [selected, setSelected] = useState(packages[standardIdx >= 0 ? standardIdx : 0]?.id);
  const active = packages.find((p) => p.id === selected) ?? packages[0];
  return (
    <ChoiceContext.Provider value={{ serviceId, minHours, packages, selected, setSelected, active }}>
      {children}
    </ChoiceContext.Provider>
  );
}

/** A package price, with "/ hour" after it for an hourly ad. */
function Price({ pkg, className }: { pkg: PackageOption | undefined; className?: string }) {
  const t = useT();
  return (
    <span className={cn("whitespace-nowrap", className)}>
      {formatLKR(pkg?.price ?? 0)}
      {pkg?.price_unit === "hour" ? (
        <span className="ml-1 text-[0.7em] font-bold text-muted-foreground">{t.browse.card.perHour}</span>
      ) : null}
    </span>
  );
}

/** How an hourly ad is charged, above its packages. */
function HourlyNote() {
  const t = useT();
  const w = t.browse.packages;
  const { minHours, packages } = useChoice();
  if (!packages.some((p) => p.price_unit === "hour")) return null;
  return (
    <div className="mb-2.5 flex items-start gap-2.5 rounded-xl bg-surface-muted p-3">
      <Icon name="schedule" className="mt-px flex-none text-[17px]" />
      <p className="min-w-0 text-xs leading-relaxed">
        <b className="block text-[13px] font-extrabold">
          {fill(w.hourly, { hours: hoursLabel(minHours ?? 1, t.common) })}
        </b>
        <span className="text-muted-foreground">{w.hourlyNote}</span>
      </p>
    </div>
  );
}

/** One full card per package: a radio group, so it works with the keyboard and screen readers. */
function PackageOptions({ name, labelledBy }: { name: string; labelledBy: string }) {
  const t = useT();
  const w = t.browse.packages;
  const { packages, selected, setSelected } = useChoice();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid gap-2.5">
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
              "block cursor-pointer rounded-xl border p-3.5 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
              isActive ? "border-foreground bg-surface-muted" : "border-border bg-surface hover:bg-hover",
            )}
          >
            <input
              type="radio"
              name={name}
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
              <b className="flex-none text-[17px]">
                <Price pkg={p} />
              </b>
            </span>
            {p.delivery_days || lines.length ? (
              <span className="mt-2 flex flex-col gap-1.5 pl-[34px]">
                {p.delivery_days ? (
                  <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                    <Icon name="schedule" className="flex-none text-[15px]" />
                    {p.delivery_days === 1 ? w.deliveryOne : fill(w.deliveryMany, { count: p.delivery_days })}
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
  );
}

/**
 * Choose a Package on phones and tablets: the package cards, then whatever
 * the page passes as children (the reviews), then a bar that stays above the
 * bottom tab bar with the chosen package, its price and the Continue button.
 * On a computer the cards and the bar give way to the BookingCard beside the
 * page; the children stay where they are.
 */
export function PackagePicker({ children }: { children?: React.ReactNode }) {
  const t = useT();
  const w = t.browse.packages;
  const { active } = useChoice();
  const { guest, bookHref } = useBookHref();

  return (
    <>
      <section className="mt-6 lg:hidden" aria-labelledby="choose-package">
        <h2 id="choose-package" className="mb-2.5 text-[11px] font-extrabold uppercase text-muted-foreground">
          {w.choose}
        </h2>
        <HourlyNote />
        <PackageOptions name="package" labelledBy="choose-package" />
      </section>

      {children}

      {/* Stays in view above the floating tab bar; at the end of the page it
          settles in place, so it never hides the last of the content. */}
      <div className={cn("sticky z-30 mt-6 lg:hidden", guest ? "bottom-[max(12px,env(safe-area-inset-bottom))]" : "bottom-[calc(80px+max(12px,env(safe-area-inset-bottom)))]")}>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3 pl-4 shadow-float">
          <span className="min-w-0">
            <MarqueeText className="text-xs text-muted-foreground">
              {w.selected} · <span className="capitalize">{active?.name}</span>
            </MarqueeText>
            <strong className="block text-[19px] leading-tight">
              <Price pkg={active} />
            </strong>
          </span>
          <Link
            href={bookHref}
            className={cn(buttonVariants({ variant: "primary" }), "flex-none")}
          >
            {guest ? w.signInToBook : w.continue}
            <Icon name="chevron_right" className="text-lg" />
          </Link>
        </div>
      </div>
    </>
  );
}

/**
 * The booking card beside the service on a computer: the package choice, the
 * chosen price and Continue, staying in view while the page scrolls. Without
 * packages it says so, as the phone page does.
 */
export function BookingCard({ noPackages }: { noPackages: string }) {
  const t = useT();
  const w = t.browse.packages;
  const { packages, active } = useChoice();
  const { guest, bookHref } = useBookHref();

  return (
    <section aria-labelledby="choose-package-desk" className="rounded-xl border border-border bg-surface p-5 shadow-card">
      <h2 id="choose-package-desk" className="text-[22px]">
        {w.choose}
      </h2>
      {packages.length === 0 ? (
        <StateNote artwork="packages" size={48}><p>{noPackages}</p></StateNote>
      ) : (
        <>
          <div className="mt-4">
            <HourlyNote />
            <PackageOptions name="package-desk" labelledBy="choose-package-desk" />
          </div>
          <div className="mt-5 border-t border-border pt-4">
            <MarqueeText className="text-xs text-muted-foreground">
              {w.selected} · <span className="capitalize">{active?.name}</span>
            </MarqueeText>
            <strong className="block text-[26px] leading-tight">
              <Price pkg={active} />
            </strong>
          </div>
          <Link
            href={bookHref}
            className={cn(buttonVariants({ variant: "primary", size: "lg", block: true }), "mt-4")}
          >
            {guest ? w.signInToBook : w.continue}
            <Icon name="chevron_right" className="text-lg" />
          </Link>
        </>
      )}
    </section>
  );
}
