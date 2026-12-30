import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isOtherSubservice } from "@/lib/subcategory-art";
import type { Place } from "@/lib/places";
import { sponsoredServiceIds } from "@/lib/server/sponsored";
import { correctQuery, normalise, searchTerms, vocabulary } from "@/lib/search-words";
import { PAGE_SIZE, queryWords, type BrowseFilters, type GenderChoice, type Catalog, type CatalogCategory, type CatalogSubcategory } from "./filters";

/**
 * The Browse search, run with the signed-in person's own client, so the
 * database rules decide what is visible (active ads of sellers who are not
 * paused). One query for the results with their total count; a second small
 * one only for Sponsored ads. "Nearest" and the distance filter use
 * `services_near` (migration 0019); if that is not there yet, they are left
 * out quietly.
 */

export type BrowseRow = {
  id: string;
  title: string;
  price: number;
  price_unit: string;
  location_area: string | null;
  category: { name: string; slug: string } | null;
  subcategory: { name: string; slug: string; image_url?: string | null } | null;
  custom_subcategory: string | null;
  seller: {
    rating: number;
    nic_verified: boolean;
    total_reviews: number;
    plan: { key: string } | null;
    profile: { full_name: string; avatar_url: string | null } | null;
  } | null;
};

export type BrowseResult = {
  rows: BrowseRow[];
  count: number;
  sponsored: Set<string>;
  /** Distance in km by service id, when the search used the buyer's place. */
  km: Map<string, number>;
  /** False when `services_near` failed: Nearest and Distance are then hidden. */
  nearOk: boolean;
};

/** Ads within reach of Nearest and the distance filter (the closest ones). */
const NEAR_CAP = 300;
const CHUNK = 100;

/** Categories and their subcategories (small tables), for the filters and for searching by category name. */
export async function loadCatalog(supabase: SupabaseClient, otherLabel = "Other"): Promise<Catalog> {
  const [{ data: cats }, { data: subs }] = await Promise.all([
    supabase.from("categories").select("id, name, slug").eq("is_active", true).order("sort_order"),
    supabase
      .from("subcategories")
      .select("id, name, slug, category_id")
      .eq("is_active", true)
      .order("sort_order"),
  ]);
  const categories = (cats ?? []) as CatalogCategory[];
  const subcategories = (subs ?? []) as CatalogSubcategory[];
  const withOther = new Set(subcategories.filter((s) => isOtherSubservice(s.slug, s.name)).map((s) => s.category_id));
  for (const category of categories) {
    if (!withOther.has(category.id)) subcategories.push({ id: "", slug: "other", name: otherLabel, category_id: category.id });
  }
  return { categories, subcategories };
}

/** Drops a category or subcategory the catalog does not have (an old or mistyped link). */
export function resolveFilters(f: BrowseFilters, catalog: Catalog, place: Place | null): BrowseFilters {
  const cat = catalog.categories.find((c) => c.slug === f.category);
  const sub = cat
    ? catalog.subcategories.find((s) => s.category_id === cat.id && s.slug === f.subcategory)
    : undefined;
  const out = { ...f, category: cat ? cat.slug : null, subcategory: sub ? sub.slug : null };
  if (!place) {
    out.km = null;
    if (out.sort === "nearest") out.sort = "recommended";
  }
  return out;
}

/**
 * The customer's saved home-visit choice (Settings, Home Visits), used when
 * the address has no `g`. Without the table (before migration 0045) or a
 * signed-in customer, nothing changes.
 */
export async function withSavedGender(
  supabase: SupabaseClient,
  f: BrowseFilters,
  userId: string | null | undefined,
): Promise<BrowseFilters> {
  if (f.gender !== null || !userId) return f;
  const { data, error } = await supabase
    .from("customer_prefs")
    .select("provider_gender")
    .eq("user_id", userId)
    .maybeSingle();
  const g = error ? null : (data?.provider_gender as GenderChoice | null | undefined);
  return g === "women" || g === "men" ? { ...f, gender: g } : f;
}

/** A value for a PostgREST `or` filter: LIKE wildcards escaped, then quoted, so commas, dots and brackets stay plain text. */
function likeValue(word: string): string {
  const like = `*${word.replace(/[\\%_]/g, "\\$&")}*`;
  return `"${like.replace(/[\\"]/g, "\\$&")}"`;
}

/**
 * One `or` group per typed word: the word, its stem ("plumber" to "plumb")
 * or an everyday synonym ("ac" to air conditioning) must appear in the
 * title, description, area, category or subcategory.
 */
function wordGroups(q: string, catalog: Catalog): string[] {
  return queryWords(q).map((word) => {
    const terms = searchTerms(word);
    const parts: string[] = [];
    for (const term of terms.length ? terms : [word]) {
      const v = likeValue(term);
      parts.push(`title.ilike.${v}`, `description.ilike.${v}`, `location_area.ilike.${v}`);
    }
    const hit = (name: string) => terms.some((term) => normalise(name).includes(term));
    const cats = catalog.categories.filter((c) => hit(c.name)).map((c) => c.id);
    const subs = catalog.subcategories.filter((s) => s.id && hit(s.name)).map((s) => s.id);
    if (cats.length) parts.push(`category_id.in.(${cats.join(",")})`);
    if (subs.length) parts.push(`subcategory_id.in.(${subs.join(",")})`);
    return parts.join(",");
  });
}

/** The words Sewa knows: category, service and ad names, for correcting typos. */
async function knownWords(supabase: SupabaseClient, catalog: Catalog): Promise<Map<string, number>> {
  const { data } = await supabase.from("services").select("title").eq("status", "active").limit(2000);
  return vocabulary([
    ...catalog.categories.map((c) => c.name),
    ...catalog.subcategories.map((s) => s.name),
    ...((data ?? []) as { title: string }[]).map((r) => r.title),
  ]);
}

/**
 * The search, forgiving typos: when the words as typed find nothing, the
 * closest known spelling is searched instead ("plumbng" to "plumbing") and
 * `correctedTo` says so, for "Showing results for ...".
 */
export async function searchServicesFriendly(
  supabase: SupabaseClient,
  f: BrowseFilters,
  catalog: Catalog,
  place: Place | null,
): Promise<BrowseResult & { correctedTo: string | null }> {
  const first = await searchServices(supabase, f, catalog, place);
  if (first.count > 0 || !f.q) return { ...first, correctedTo: null };
  const better = correctQuery(f.q, await knownWords(supabase, catalog));
  if (!better) return { ...first, correctedTo: null };
  const second = await searchServices(supabase, { ...f, q: better }, catalog, place);
  return second.count > 0 ? { ...second, correctedTo: better } : { ...first, correctedTo: null };
}

const FULL =
  "id, title, price, price_unit, location_area, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*), seller:seller_profiles(rating, nic_verified, total_reviews, plan:plans(key), profile:profiles(full_name, avatar_url))";

type SortKeys = {
  id: string;
  price: number;
  rank_score: number;
  seller: { rating: number; total_reviews: number } | null;
};

/**
 * The filtered services query. `select` is the column list; seller filters
 * turn the seller (and plan) into inner joins so they filter the ads.
 */
function filtered(
  supabase: SupabaseClient,
  f: BrowseFilters,
  catalog: Catalog,
  select: "full" | "keys" | "id",
  options?: { count?: "exact"; head?: boolean },
) {
  const gender = f.gender === "women" ? "woman" : f.gender === "men" ? "man" : null;
  const sellerInner = f.verified || f.pro || f.rating !== null || gender !== null;
  const plan = `plan:plans${f.pro ? "!inner" : ""}(key)`;
  const seller = `seller:seller_profiles${sellerInner ? "!inner" : ""}`;
  const columns =
    select === "full"
      ? FULL.replace("seller:seller_profiles", seller).replace("plan:plans(key)", plan)
      : select === "keys"
        ? `id, price, rank_score, ${seller}(rating, total_reviews${f.pro ? `, ${plan}` : ""})`
        : sellerInner
          ? `id, ${seller}(rating${f.pro ? `, ${plan}` : ""})`
          : "id";
  let query = supabase.from("services").select(columns, options).eq("status", "active");

  const cat = catalog.categories.find((c) => c.slug === f.category);
  const sub = cat && catalog.subcategories.find((s) => s.category_id === cat.id && s.slug === f.subcategory);
  if (cat) query = query.eq("category_id", cat.id);
  if (sub) query = sub.id ? query.eq("subcategory_id", sub.id) : query.is("subcategory_id", null);
  if (f.min !== null) query = query.gte("price", f.min);
  if (f.max !== null) query = query.lte("price", f.max);
  if (f.verified) query = query.eq("seller.nic_verified", true);
  if (f.rating !== null) query = query.gte("seller.rating", f.rating).gte("seller.total_reviews", 1);
  if (f.pro) query = query.neq("seller.plan.key", "starter");
  if (gender) query = query.eq("seller.gender", gender);
  for (const group of wordGroups(f.q, catalog)) query = query.or(group);
  return query;
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Ads near a place, nearest first. Ads that cover the place's whole district
 * count as 0 km (migration 0023). Before 0023 runs the function has no
 * district argument, so the call is made again without it.
 */
export async function servicesNear(supabase: SupabaseClient, place: Place, km: number | null, limit: number) {
  const args = { p_lat: place.lat, p_lng: place.lng, p_km: km };
  const first = await supabase.rpc("services_near", { ...args, p_district: place.district }).limit(limit);
  if (!first.error) return first;
  return supabase.rpc("services_near", args).limit(limit);
}

/** Orders ads the way the chosen sort asks (used when the list comes from `services_near`). */
function compare(sort: BrowseFilters["sort"], km: Map<string, number>) {
  return (a: SortKeys, b: SortKeys) => {
    const rank = Number(b.rank_score) - Number(a.rank_score);
    switch (sort) {
      case "nearest":
        return (km.get(a.id) ?? 0) - (km.get(b.id) ?? 0) || rank;
      case "price_asc":
        return Number(a.price) - Number(b.price) || rank;
      case "price_desc":
        return Number(b.price) - Number(a.price) || rank;
      case "rating":
        return (
          Number(b.seller?.rating ?? 0) - Number(a.seller?.rating ?? 0) ||
          Number(b.seller?.total_reviews ?? 0) - Number(a.seller?.total_reviews ?? 0) ||
          rank
        );
      default:
        return rank;
    }
  };
}

/**
 * Runs the search. `countOnly` skips the rows (the "Show N Results" button).
 * Pages are cumulative: page 2 shows the first 120 results.
 */
export async function searchServices(
  supabase: SupabaseClient,
  f: BrowseFilters,
  catalog: Catalog,
  place: Place | null,
  countOnly = false,
): Promise<BrowseResult> {
  const wanted = PAGE_SIZE * f.page;
  const empty: BrowseResult = { rows: [], count: 0, sponsored: new Set(), km: new Map(), nearOk: true };
  const useNear = Boolean(place) && (f.sort === "nearest" || f.km !== null);

  if (useNear && place) {
    const { data: near, error } = await servicesNear(supabase, place, f.km, NEAR_CAP);
    if (!error && Array.isArray(near)) {
      const km = new Map((near as { id: string; km: number }[]).map((r) => [r.id, Number(r.km)]));
      if (km.size === 0) return { ...empty, km };
      // Which of the nearby ads pass the other filters (ids only, a few small queries).
      const found = await Promise.all(
        chunks([...km.keys()], CHUNK).map((ids) =>
          countOnly
            ? filtered(supabase, f, catalog, "id", { count: "exact", head: true }).in("id", ids)
            : filtered(supabase, f, catalog, "keys").in("id", ids),
        ),
      );
      if (countOnly) return { ...empty, km, count: found.reduce((n, r) => n + (r.count ?? 0), 0) };
      const keys = found.flatMap((r) => (r.data ?? []) as unknown as SortKeys[]).sort(compare(f.sort, km));
      let order = keys.map((k) => k.id);
      let sponsored = new Set<string>();
      if (f.sort === "recommended") {
        const boosted = (await sponsoredServiceIds()).filter((id) => km.has(id) && order.includes(id)).slice(0, 2);
        sponsored = new Set(boosted);
        order = [...boosted, ...order.filter((id) => !sponsored.has(id))];
      }
      const pageIds = order.slice(0, wanted);
      const full = await Promise.all(
        chunks(pageIds, CHUNK).map((ids) => supabase.from("services").select(FULL).in("id", ids)),
      );
      const byId = new Map(full.flatMap((r) => (r.data ?? []) as unknown as BrowseRow[]).map((r) => [r.id, r]));
      const rows = pageIds.map((id) => byId.get(id)).filter((r): r is BrowseRow => Boolean(r));
      return { rows, count: keys.length, sponsored, km, nearOk: true };
    }
    // services_near is not there yet (or failed): search without distance.
    const fallback: BrowseFilters = { ...f, km: null, sort: f.sort === "nearest" ? "recommended" : f.sort };
    const result = await searchServices(supabase, fallback, catalog, null, countOnly);
    return { ...result, nearOk: false };
  }

  if (countOnly) {
    const { count } = await filtered(supabase, f, catalog, "id", { count: "exact", head: true });
    return { ...empty, count: count ?? 0 };
  }

  const main = (bySeller: boolean) => {
    let query = filtered(supabase, f, catalog, "full", { count: "exact" });
    if (f.sort === "price_asc") query = query.order("price", { ascending: true });
    else if (f.sort === "price_desc") query = query.order("price", { ascending: false });
    else if (bySeller)
      query = query
        .order("seller(rating)", { ascending: false })
        .order("seller(total_reviews)", { ascending: false });
    // Ties: rating, reviews and reliability (strikes lower an ad), then a fixed order so pages do not shift.
    return query.order("rank_score", { ascending: false }).order("id", { ascending: true }).range(0, wanted - 1);
  };
  const run = async () => {
    const first = await main(f.sort === "rating");
    // Ordering by the seller's rating needs a newer PostgREST; fall back to the ad ranking.
    return first.error && f.sort === "rating" ? main(false) : first;
  };

  const boostedIds = f.sort === "recommended" ? await sponsoredServiceIds() : [];
  const [{ data, count }, boosted] = await Promise.all([
    run(),
    boostedIds.length > 0
      ? filtered(supabase, f, catalog, "full").in("id", boostedIds)
      : Promise.resolve({ data: [] as unknown[] }),
  ]);
  const ranked = (data ?? []) as unknown as BrowseRow[];
  // Up to two boosted ads that match the search go first, marked Sponsored.
  const boostedRows = (boosted.data ?? []) as unknown as BrowseRow[];
  const sponsoredRows = boostedIds
    .map((id) => boostedRows.find((r) => r.id === id))
    .filter((r): r is BrowseRow => Boolean(r))
    .slice(0, 2);
  const sponsored = new Set(sponsoredRows.map((r) => r.id));
  const rows = [...sponsoredRows, ...ranked.filter((r) => !sponsored.has(r.id))].slice(0, Math.max(wanted, sponsoredRows.length));
  return { rows, count: count ?? rows.length, sponsored, km: new Map(), nearOk: true };
}
