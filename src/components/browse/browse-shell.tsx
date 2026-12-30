"use client";

import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { cn } from "@/lib/utils";
import {
  activeFilterCount,
  cleanQuery,
  filtersToQuery,
  MIN_QUERY,
  withoutFilters,
  type BrowseFilters,
  type Catalog,
} from "@/app/(app)/browse/filters";
import { FilterFields, amount } from "./filter-fields";
import { FilterSheet } from "./filter-sheet";
import { SortMenu } from "./sort-menu";

type BrowseContextValue = {
  filters: BrowseFilters;
  /** Changes some filters (back to the first page unless `page` is given) and loads the results. */
  update: (patch: Partial<BrowseFilters>, options?: { keepScroll?: boolean }) => void;
  /** Every filter and the search words off. */
  clearAll: () => void;
  pending: boolean;
};

const BrowseContext = createContext<BrowseContextValue | null>(null);

export function useBrowse(): BrowseContextValue {
  const value = useContext(BrowseContext);
  if (!value) throw new Error("useBrowse outside BrowseShell");
  return value;
}

/** A chip in the row under the search: filled and removable when on, quiet when it only suggests a filter. */
function Chip({
  children,
  onClick,
  active,
  icon,
  trailing,
  label,
  className,
  ...rest
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  icon?: string;
  trailing?: string;
  label?: string;
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children">) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "inline-flex min-h-10 flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-extrabold tap active:scale-[.98]",
        active ? "bg-control text-control-foreground" : "bg-surface-muted hover:bg-hover",
        className,
      )}
      {...rest}
    >
      {icon ? <Icon name={icon} filled={icon === "star"} className="text-[15px]" /> : null}
      {children}
      {trailing ? <Icon name={trailing} className="-mr-0.5 text-[15px]" /> : null}
    </button>
  );
}

/**
 * Browse: a search field, Sort, Filters (a bottom sheet on phones, a sidebar
 * on computers) and the filters that are on as removable chips. Everything
 * lives in the address; the server renders the results (`children`) and this
 * only changes the address, without a full reload.
 */
export function BrowseShell({
  filters,
  catalog,
  placeName,
  nearOk,
  count,
  children,
}: {
  filters: BrowseFilters;
  catalog: Catalog;
  placeName: string | null;
  nearOk: boolean;
  count: number;
  children: React.ReactNode;
}) {
  const t = useT();
  const tb = t.browse.browse;
  const tf = t.browse.filters;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // The filters the next change builds on: the latest asked for, or the address once it has caught up.
  const target = useRef(filters);
  useEffect(() => {
    if (!pending) target.current = filters;
  }, [filters, pending]);

  // The search field. Typing searches after a short pause; a change from
  // elsewhere (Clear All, a link) shows in the field.
  const [text, setText] = useState(filters.q);
  const [sentQ, setSentQ] = useState(filters.q);
  const [seenQ, setSeenQ] = useState(filters.q);
  if (filters.q !== seenQ) {
    setSeenQ(filters.q);
    if (filters.q !== sentQ && !pending) {
      setText(filters.q);
      setSentQ(filters.q);
    }
  }

  function go(next: BrowseFilters, keepScroll = false) {
    target.current = next;
    setSentQ(next.q);
    const qs = filtersToQuery(next);
    startTransition(() => router.replace(qs ? `/browse?${qs}` : "/browse", { scroll: false }));
    // New results start at the top of the list.
    const box = top.current;
    if (!keepScroll && box && box.getBoundingClientRect().top < 0) {
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: window.scrollY + box.getBoundingClientRect().top - 12, behavior: reduced ? "auto" : "smooth" });
    }
  }

  function update(patch: Partial<BrowseFilters>, options?: { keepScroll?: boolean }) {
    const base = target.current;
    const next: BrowseFilters = { ...base, page: 1, ...patch };
    if ("category" in patch && patch.category !== base.category && !("subcategory" in patch)) next.subcategory = null;
    go(next, options?.keepScroll);
  }

  function clearAll() {
    setText("");
    go({ ...withoutFilters(target.current), q: "" });
  }

  useEffect(() => {
    const q = cleanQuery(text);
    if (q === target.current.q) return;
    if (q && Array.from(q).length < MIN_QUERY) return;
    const id = setTimeout(() => update({ q }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const active = activeFilterCount(filters);
  const category = catalog.categories.find((c) => c.slug === filters.category);
  const subcategory = catalog.subcategories.find(
    (s) => s.category_id === category?.id && s.slug === filters.subcategory,
  );
  const priceChip =
    filters.min !== null && filters.max !== null
      ? fill(tf.chipPriceRange, { min: amount(filters.min), max: amount(filters.max) })
      : filters.min !== null
        ? fill(tf.chipPriceFrom, { min: amount(filters.min) })
        : filters.max !== null
          ? fill(tf.chipPriceTo, { max: amount(filters.max) })
          : null;
  const nearUsable = Boolean(placeName) && nearOk;

  // The filters that are on, each removable.
  const on: { key: string; label: string; icon?: string; remove: Partial<BrowseFilters> }[] = [];
  if (category) on.push({ key: "category", label: category.name, remove: { category: null, subcategory: null } });
  if (subcategory) on.push({ key: "subcategory", label: subcategory.name, remove: { subcategory: null } });
  if (priceChip) on.push({ key: "price", label: priceChip, remove: { min: null, max: null } });
  if (filters.rating !== null)
    on.push({ key: "rating", label: fill(tf.chipRating, { rating: filters.rating }), icon: "star", remove: { rating: null } });
  if (filters.verified) on.push({ key: "verified", label: tf.chipVerified, icon: "verified", remove: { verified: false } });
  if (filters.pro) on.push({ key: "pro", label: tf.chipPro, icon: "crown", remove: { pro: false } });
  if (filters.km !== null && nearUsable)
    on.push({ key: "km", label: fill(tf.within, { km: filters.km }), icon: "location_on", remove: { km: null } });
  if (filters.gender === "women" || filters.gender === "men")
    on.push({
      key: "gender",
      label: filters.gender === "women" ? t.visits.chipWomen : t.visits.chipMen,
      icon: "home",
      remove: { gender: "any" },
    });

  // Quick filters suggested while they are off (phones and tablets; computers have the sidebar).
  const suggest: { key: string; label: string; icon: string; add: Partial<BrowseFilters> }[] = [];
  if (!filters.verified) suggest.push({ key: "verified", label: tf.chipVerified, icon: "verified", add: { verified: true } });
  if (filters.rating === null) suggest.push({ key: "rating", label: fill(tf.chipRating, { rating: 4 }), icon: "star", add: { rating: 4 } });
  if (!filters.pro) suggest.push({ key: "pro", label: tf.chipPro, icon: "crown", add: { pro: true } });

  const resultsText = count === 1 ? tb.resultsOne : fill(tb.resultsMany, { count: amount(count) });
  const typedTooShort = cleanQuery(text).length > 0 && Array.from(cleanQuery(text)).length < MIN_QUERY;

  return (
    <BrowseContext.Provider value={{ filters, update, clearAll, pending }}>
      <div className="px-5 pb-6 pt-[18px] lg:grid lg:grid-cols-[256px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
        {/* Computer: every filter in a sidebar that applies at once. */}
        <aside aria-label={tf.filters} className="hidden lg:block">
          <div className="sticky top-6 max-h-[calc(100dvh-48px)] overflow-y-auto overscroll-contain pb-6 pr-1">
            <div className="flex min-h-11 items-center justify-between">
              <h2 className="text-[20px]">{tf.filters}</h2>
              {active > 0 ? (
                <button
                  type="button"
                  onClick={() => update(withoutFilters(target.current))}
                  className="rounded-full px-2 py-1 text-[13px] font-extrabold underline underline-offset-4 hover:bg-surface-muted"
                >
                  {tf.reset}
                </button>
              ) : null}
            </div>
            <FilterFields
              value={filters}
              onChange={(patch) => update(patch)}
              catalog={catalog}
              placeName={placeName}
              nearOk={nearOk}
              idPrefix="side"
            />
          </div>
        </aside>

        <div ref={top} className="min-w-0 scroll-mt-4">
          <div className="lg:flex lg:items-start lg:gap-3">
            {/* Search */}
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = cleanQuery(text);
                if (!q || Array.from(q).length >= MIN_QUERY) update({ q });
                (document.activeElement as HTMLElement | null)?.blur();
              }}
              className="min-w-0 lg:flex-1"
            >
              <div className="flex min-h-[49px] items-center gap-[9px] rounded-xl border border-border bg-surface-muted pl-3 pr-1 focus-within:border-foreground focus-within:bg-surface focus-within:ring-2 focus-within:ring-ring/30 lg:max-w-[560px]">
                <Icon name="search" className="flex-none text-lg" />
                <input
                  ref={input}
                  type="search"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={tb.search}
                  aria-label={tb.search}
                  autoComplete="off"
                  enterKeyHint="search"
                  maxLength={80}
                  style={{ outline: "none" }}
                  className="min-w-0 flex-1 bg-transparent py-3 text-sm font-semibold placeholder:font-medium placeholder:text-muted-foreground/55 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {text ? (
                  <button
                    type="button"
                    onClick={() => {
                      setText("");
                      input.current?.focus();
                      if (target.current.q) update({ q: "" });
                    }}
                    aria-label={tb.clearSearch}
                    className="flex h-10 w-10 flex-none items-center justify-center rounded-full hover:bg-hover tap active:scale-95"
                  >
                    <Icon name="cancel" className="text-[19px] text-muted-foreground" />
                  </button>
                ) : (
                  <span className="h-10 w-1 flex-none" />
                )}
              </div>
              {typedTooShort ? <p className="mt-1.5 px-1 text-xs text-muted-foreground">{tb.searchHint}</p> : null}
            </form>
            <div className="hidden lg:block">
              <SortMenu nearUsable={nearUsable} />
            </div>
          </div>

          {/* Phones and tablets: Filters, Sort, the filters that are on, quick suggestions. */}
          <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-0.5 lg:hidden">
            <Chip
              onClick={() => setSheetOpen(true)}
              active={active > 0}
              icon="tune"
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
            >
              {tf.filters}
              {active > 0 ? (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-control-foreground px-1 text-[11px] text-control">
                  {active}
                </span>
              ) : null}
            </Chip>
            <SortMenu nearUsable={nearUsable} />
            {on.length > 0 ? <span aria-hidden className="my-2 w-px flex-none bg-border" /> : null}
            {on.map((c) => (
              <Chip
                key={c.key}
                active
                icon={c.icon}
                trailing="close"
                label={fill(tf.remove, { name: c.label })}
                onClick={() => update(c.remove)}
              >
                {c.label}
              </Chip>
            ))}
            {on.length > 1 ? (
              <button
                type="button"
                onClick={() => update(withoutFilters(target.current))}
                className="min-h-10 flex-none whitespace-nowrap rounded-full px-2 text-[13px] font-extrabold underline underline-offset-4 tap"
              >
                {tf.clearAll}
              </button>
            ) : null}
            {suggest.map((c) => (
              <Chip
                key={c.key}
                icon={c.icon}
                onClick={() => update(c.add)}
                className="border border-border bg-transparent"
              >
                {c.label}
              </Chip>
            ))}
          </div>

          {/* Count, and on a computer the filters that are on. */}
          <div className="mb-3 mt-4 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2 lg:mb-5 lg:mt-5">
            <p className="flex items-center gap-2 text-xs font-bold text-muted-foreground lg:text-[13px]" aria-live="polite">
              {resultsText}
              {pending ? (
                <span
                  role="status"
                  aria-label={tb.loading}
                  className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-border-strong border-t-foreground motion-reduce:animate-none"
                />
              ) : null}
            </p>
            {on.length > 0 ? (
              <div className="hidden flex-wrap items-center gap-2 lg:flex">
                {on.map((c) => (
                  <Chip
                    key={c.key}
                    active
                    icon={c.icon}
                    trailing="close"
                    label={fill(tf.remove, { name: c.label })}
                    onClick={() => update(c.remove)}
                    className="min-h-9"
                  >
                    {c.label}
                  </Chip>
                ))}
                <button
                  type="button"
                  onClick={() => update(withoutFilters(target.current))}
                  className="min-h-9 rounded-full px-2 text-[13px] font-extrabold underline underline-offset-4 hover:bg-surface-muted"
                >
                  {tf.clearAll}
                </button>
              </div>
            ) : null}
          </div>

          <div
            aria-busy={pending}
            className={cn("transition-opacity duration-200", pending && "opacity-50 delay-150")}
          >
            {children}
          </div>
        </div>
      </div>

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        applied={filters}
        catalog={catalog}
        placeName={placeName}
        nearOk={nearOk}
        appliedCount={count}
        onApply={(next) => {
          setSheetOpen(false);
          update({ ...next, q: target.current.q, sort: target.current.sort });
        }}
      />
    </BrowseContext.Provider>
  );
}
