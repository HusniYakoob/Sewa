/**
 * Browse search state, kept in the address so results can be shared, the
 * back button works and other pages can link in with filters:
 * `/browse?q=&category=&subcategory=&sort=&min=&max=&rating=&verified=1&pro=1&km=&g=&page=`.
 * `g` is women, men or any. With no `g`, a customer's saved choice (Settings,
 * Home Visits) is used; `g=any` turns it off for one search.
 * Pure functions, used on the server (to search) and in the browser (to
 * build the next address).
 */

export const SORTS = ["recommended", "nearest", "price_asc", "price_desc", "rating"] as const;
export type Sort = (typeof SORTS)[number];

export const RATINGS = [4, 4.5] as const;
export const DISTANCES = [5, 10, 25] as const;

/** Who comes to the home: providers who said they are women, or men. */
export const GENDERS = ["women", "men"] as const;
export type GenderChoice = (typeof GENDERS)[number];

/** Price presets in LKR: up to 5,000; 5,000 to 15,000; 15,000 and up. */
export const PRICE_PRESETS = [
  { key: "low", min: null, max: 5000 },
  { key: "mid", min: 5000, max: 15000 },
  { key: "high", min: 15000, max: null },
] as const;

export const PAGE_SIZE = 60;
export const MAX_PAGE = 20;
export const MIN_QUERY = 2;
const MAX_QUERY = 80;
const MAX_PRICE = 10_000_000;

export type CatalogCategory = { id: string; name: string; slug: string };
export type CatalogSubcategory = { id: string; name: string; slug: string; category_id: string };
/** Active categories and subcategories, for the filters and for searching by category name. */
export type Catalog = { categories: CatalogCategory[]; subcategories: CatalogSubcategory[] };

export type BrowseFilters = {
  q: string;
  category: string | null;
  subcategory: string | null;
  sort: Sort;
  min: number | null;
  max: number | null;
  rating: number | null;
  verified: boolean;
  pro: boolean;
  km: number | null;
  /** null: not in the address (the saved choice applies); "any": anyone, for this search. */
  gender: GenderChoice | "any" | null;
  page: number;
};

export const EMPTY_FILTERS: BrowseFilters = {
  q: "",
  category: null,
  subcategory: null,
  sort: "recommended",
  min: null,
  max: null,
  rating: null,
  verified: false,
  pro: false,
  km: null,
  gender: null,
  page: 1,
};

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function one(p: Params, key: string): string | undefined {
  if (p instanceof URLSearchParams) return p.get(key) ?? undefined;
  const v = p[key];
  return Array.isArray(v) ? v[0] : v;
}

/** What someone typed, tidied: no control characters or `*`, single spaces, at most 80 characters. */
export function cleanQuery(raw: string | undefined | null): string {
  if (!raw) return "";
  return Array.from(
    raw
      .replace(/[\u0000-\u001f\u007f*]/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  )
    .slice(0, MAX_QUERY)
    .join("")
    .trim();
}

/** The words searched for: at least two letters each, at most five words. */
export function queryWords(q: string): string[] {
  if (Array.from(q).length < MIN_QUERY) return [];
  return q
    .split(" ")
    .filter((w) => Array.from(w).length >= MIN_QUERY)
    .slice(0, 5);
}

function slug(v: string | undefined): string | null {
  return v && /^[a-z0-9][a-z0-9-]{0,80}$/.test(v) ? v : null;
}

function price(v: string | undefined): number | null {
  if (!v || !/^\d{1,9}$/.test(v)) return null;
  const n = Number(v);
  return n >= 0 && n <= MAX_PRICE ? n : null;
}

/** Reads the address (or a form) into filters; anything unknown is dropped. */
export function parseFilters(p: Params): BrowseFilters {
  const sort = one(p, "sort");
  const rating = Number(one(p, "rating"));
  const km = Number(one(p, "km"));
  const page = Number(one(p, "page"));
  const g = one(p, "g");
  let min = price(one(p, "min"));
  let max = price(one(p, "max"));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  if (min === 0) min = null;
  const category = slug(one(p, "category"));
  return {
    q: cleanQuery(one(p, "q")),
    category,
    subcategory: category ? slug(one(p, "subcategory")) : null,
    sort: (SORTS as readonly string[]).includes(sort ?? "") ? (sort as Sort) : "recommended",
    min,
    max,
    rating: (RATINGS as readonly number[]).includes(rating) ? rating : null,
    verified: one(p, "verified") === "1",
    pro: one(p, "pro") === "1",
    km: (DISTANCES as readonly number[]).includes(km) ? km : null,
    gender: g === "any" || (GENDERS as readonly string[]).includes(g ?? "") ? (g as GenderChoice | "any") : null,
    page: Number.isInteger(page) && page > 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/** Filters back into an address query, leaving out the defaults. */
export function filtersToQuery(f: BrowseFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.category) p.set("category", f.category);
  if (f.category && f.subcategory) p.set("subcategory", f.subcategory);
  if (f.sort !== "recommended") p.set("sort", f.sort);
  if (f.min !== null) p.set("min", String(f.min));
  if (f.max !== null) p.set("max", String(f.max));
  if (f.rating !== null) p.set("rating", String(f.rating));
  if (f.verified) p.set("verified", "1");
  if (f.pro) p.set("pro", "1");
  if (f.km !== null) p.set("km", String(f.km));
  if (f.gender) p.set("g", f.gender);
  if (f.page > 1) p.set("page", String(f.page));
  return p.toString();
}

/** How many filters are on (the number on the Filters chip); search and sort do not count. */
export function activeFilterCount(f: BrowseFilters): number {
  return (
    (f.category ? 1 : 0) +
    (f.subcategory ? 1 : 0) +
    (f.min !== null || f.max !== null ? 1 : 0) +
    (f.rating !== null ? 1 : 0) +
    (f.verified ? 1 : 0) +
    (f.pro ? 1 : 0) +
    (f.km !== null ? 1 : 0) +
    (f.gender === "women" || f.gender === "men" ? 1 : 0)
  );
}

/**
 * The same search with every filter off (the words and the sort stay). A
 * women or men choice becomes "any" for this search, so a saved choice does
 * not come straight back.
 */
export function withoutFilters(f: BrowseFilters): BrowseFilters {
  return { ...EMPTY_FILTERS, q: f.q, sort: f.sort, gender: f.gender === null ? null : "any" };
}
