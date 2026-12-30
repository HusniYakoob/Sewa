"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import {
  DISTANCES,
  GENDERS,
  PRICE_PRESETS,
  RATINGS,
  type BrowseFilters,
  type Catalog,
} from "@/app/(app)/browse/filters";

/** LKR amounts as "5,000" (the same on the server and in the browser). */
export const amount = (n: number) => new Intl.NumberFormat("en-US").format(n);

/** A choice chip: filled when chosen. Used inside a radiogroup. */
function Choice({
  selected,
  onSelect,
  children,
  icon,
}: {
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
  icon?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-extrabold transition-colors",
        selected ? "bg-control text-control-foreground" : "bg-surface-muted hover:bg-hover",
      )}
    >
      {icon ? <Icon name={icon} filled={icon === "star"} className="text-[14px]" /> : null}
      {children}
    </button>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-border py-5 last:border-b-0 lg:py-[18px]">
      <h3 className="text-[15px] font-extrabold">{title}</h3>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** An on and off switch row with a short explanation. */
function Toggle({
  label,
  hint,
  icon,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  icon: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center gap-3 rounded-xl py-1.5 text-left tap"
    >
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface-muted">
        <Icon name={icon} className="text-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative h-[26px] w-[44px] flex-none rounded-full transition-colors duration-200",
          checked ? "bg-control" : "bg-border-strong",
        )}
      >
        <span
          className={cn(
            "absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-surface shadow-sm transition-transform duration-200 motion-reduce:transition-none",
            checked && "translate-x-[18px]",
          )}
        />
      </span>
    </button>
  );
}

/** Min and max price fields; a typed amount is used after a short pause, on Enter or on leaving the field. */
function PriceFields({
  min,
  max,
  onChange,
  idPrefix,
}: {
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
  idPrefix: string;
}) {
  const tf = useT().browse.filters;
  const [text, setText] = useState({ min: min?.toString() ?? "", max: max?.toString() ?? "" });
  const [seen, setSeen] = useState({ min, max });
  // A preset or Reset changes the amounts from outside: show them.
  if (seen.min !== min || seen.max !== max) {
    setSeen({ min, max });
    setText({ min: min?.toString() ?? "", max: max?.toString() ?? "" });
  }
  const parse = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\D/g, "").slice(0, 9)) || null);
  const commit = () => {
    const a = parse(text.min);
    const b = parse(text.max);
    if (a === min && b === max) return;
    onChange(a, b);
  };

  useEffect(() => {
    const id = setTimeout(commit, 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const field = (key: "min" | "max", label: string, placeholder: string) => (
    <label htmlFor={`${idPrefix}-${key}`} className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-[11px] font-bold text-muted-foreground">{label}</span>
      <span className="relative block">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[12px] font-extrabold text-muted-foreground">
          LKR
        </span>
        <input
          id={`${idPrefix}-${key}`}
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={placeholder}
          value={text[key] ? amount(Number(text[key].replace(/\D/g, "")) || 0) : ""}
          onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value.replace(/\D/g, "").slice(0, 9) }))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
              (e.target as HTMLInputElement).blur();
            }
          }}
          className="min-h-12 w-full rounded-xl border border-border bg-surface-muted pl-12 pr-3 text-sm font-semibold placeholder:font-medium placeholder:text-muted-foreground/55 focus-visible:border-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />
      </span>
    </label>
  );

  return (
    <div className="mt-3 flex items-end gap-2.5">
      {field("min", tf.minLabel, tf.min)}
      <span aria-hidden className="mb-3.5 h-px w-3 flex-none bg-border-strong" />
      {field("max", tf.maxLabel, tf.max)}
    </div>
  );
}

/**
 * Every filter, used in the Filters sheet on phones (changes a draft, shown
 * with "Show N Results") and in the sidebar on computers (applies at once).
 */
export function FilterFields({
  value,
  onChange,
  catalog,
  placeName,
  nearOk,
  idPrefix,
}: {
  value: BrowseFilters;
  onChange: (patch: Partial<BrowseFilters>) => void;
  catalog: Catalog;
  placeName: string | null;
  nearOk: boolean;
  idPrefix: string;
}) {
  const t = useT();
  const tf = t.browse.filters;
  const tv = t.visits;
  const category = catalog.categories.find((c) => c.slug === value.category);
  const subs = category ? catalog.subcategories.filter((s) => s.category_id === category.id) : [];
  const presetLabels = { low: tf.priceLow5k, mid: tf.priceMid, high: tf.priceHigh15k };
  const anyPrice = value.min === null && value.max === null;

  return (
    <div>
      {catalog.categories.length > 0 ? (
        <Section title={tf.category}>
          <div role="radiogroup" aria-label={tf.category} className="flex flex-wrap gap-2">
            <Choice selected={!value.category} onSelect={() => onChange({ category: null, subcategory: null })}>
              {tf.allCategories}
            </Choice>
            {catalog.categories.map((c) => (
              <Choice
                key={c.id}
                selected={value.category === c.slug}
                onSelect={() => onChange({ category: c.slug, subcategory: null })}
              >
                {c.name}
              </Choice>
            ))}
          </div>
          {subs.length > 0 ? (
            <div className="mt-4">
              <h4 className="text-[13px] font-extrabold text-muted-foreground">{tf.subcategory}</h4>
              <div role="radiogroup" aria-label={tf.subcategory} className="mt-2 flex flex-wrap gap-2">
                <Choice selected={!value.subcategory} onSelect={() => onChange({ subcategory: null })}>
                  {tf.allTypes}
                </Choice>
                {subs.map((s) => (
                  <Choice
                    key={s.id}
                    selected={value.subcategory === s.slug}
                    onSelect={() => onChange({ subcategory: s.slug })}
                  >
                    {s.name}
                  </Choice>
                ))}
              </div>
            </div>
          ) : null}
        </Section>
      ) : null}

      <Section title={tf.price}>
        <div role="radiogroup" aria-label={tf.price} className="flex flex-wrap gap-2">
          <Choice selected={anyPrice} onSelect={() => onChange({ min: null, max: null })}>
            {tf.anyPrice}
          </Choice>
          {PRICE_PRESETS.map((p) => (
            <Choice
              key={p.key}
              selected={value.min === p.min && value.max === p.max}
              onSelect={() => onChange({ min: p.min, max: p.max })}
            >
              {presetLabels[p.key]}
            </Choice>
          ))}
        </div>
        <PriceFields
          min={value.min}
          max={value.max}
          idPrefix={idPrefix}
          onChange={(min, max) =>
            onChange(min !== null && max !== null && min > max ? { min: max, max: min } : { min, max })
          }
        />
      </Section>

      <Section title={tf.rating} hint={tf.ratingHint}>
        <div role="radiogroup" aria-label={tf.rating} className="flex flex-wrap gap-2">
          <Choice selected={value.rating === null} onSelect={() => onChange({ rating: null })}>
            {tf.anyRating}
          </Choice>
          {RATINGS.map((r) => (
            <Choice key={r} icon="star" selected={value.rating === r} onSelect={() => onChange({ rating: r })}>
              {r === 4 ? tf.rating4 : tf.rating45}
            </Choice>
          ))}
        </div>
      </Section>

      <Section title={tf.seller}>
        <Toggle
          label={tf.verified}
          hint={tf.verifiedHint}
          icon="verified"
          checked={value.verified}
          onChange={(verified) => onChange({ verified })}
        />
        <Toggle
          label={tf.pro}
          hint={tf.proHint}
          icon="crown"
          checked={value.pro}
          onChange={(pro) => onChange({ pro })}
        />
      </Section>

      <Section title={tv.filterTitle} hint={tv.filterHint}>
        <div role="radiogroup" aria-label={tv.filterTitle} className="flex flex-wrap gap-2">
          <Choice
            selected={value.gender !== "women" && value.gender !== "men"}
            onSelect={() => onChange({ gender: "any" })}
          >
            {tv.anyone}
          </Choice>
          {GENDERS.map((g) => (
            <Choice key={g} selected={value.gender === g} onSelect={() => onChange({ gender: g })}>
              {g === "women" ? tv.women : tv.men}
            </Choice>
          ))}
        </div>
      </Section>

      {placeName && nearOk ? (
        <Section title={tf.distance} hint={fill(tf.distanceFrom, { place: placeName })}>
          <div role="radiogroup" aria-label={tf.distance} className="flex flex-wrap gap-2">
            <Choice selected={value.km === null} onSelect={() => onChange({ km: null })}>
              {tf.anyDistance}
            </Choice>
            {DISTANCES.map((km) => (
              <Choice key={km} selected={value.km === km} onSelect={() => onChange({ km })}>
                {fill(tf.within, { km })}
              </Choice>
            ))}
          </div>
        </Section>
      ) : !placeName ? (
        <Section title={tf.distance}>
          <div className="rounded-xl bg-surface-muted p-3">
            <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <Icon name="location_on" className="mt-px flex-none text-[16px]" />
              {tf.distanceHint}
            </p>
            <Link
              href="/home"
              className="ml-6 mt-2 inline-flex min-h-10 items-center rounded-full bg-surface px-3.5 text-[13px] font-extrabold hover:bg-hover tap active:scale-[.98]"
            >
              {tf.chooseLocation}
            </Link>
          </div>
        </Section>
      ) : null}
    </div>
  );
}
