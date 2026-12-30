import { sellingModeBlock } from "@/components/buying-only";
/* eslint-disable @next/next/no-img-element */
import { StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { categoryImage } from "@/lib/category-art";
import { getDictionary } from "@/i18n/server";
import { subserviceCards } from "@/lib/subcategory-art";
import { fill } from "@/i18n/format";
import { ART_SIZES, artImg } from "@/lib/art-image";
import { SearchField } from "@/components/search/search-field";
import { ServiceCard } from "@/components/service-card";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth";
import { getBuyerPlace } from "@/lib/places";
import { coverPhotos } from "@/lib/server/service-covers";
import { listingArt } from "@/lib/subcategory-art";
import { nameMatches } from "@/lib/search-words";
import { EMPTY_FILTERS, MIN_QUERY, cleanQuery } from "../browse/filters";
import { loadCatalog, resolveFilters, searchServicesFriendly, withSavedGender } from "../browse/search";

/** Ads shown on the Services page for a search; the rest are one tap away in Browse. */
const SHOWN = 12;

/**
 * Services: one search field at the top. Empty, the page shows every main
 * category; typing searches as you go (forgiving typos and word endings, see
 * lib/search-words.ts) and shows matching service types and ads, with Browse
 * one tap away for filters and sorting.
 */
export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const blocked = await sellingModeBlock();
  if (blocked) return blocked;
  const supabase = await createClient();
  const t = await getDictionary();
  const tc = t.browse.categories;
  const raw = (await searchParams).q;
  const q = cleanQuery(Array.isArray(raw) ? raw[0] : raw);
  const searching = Array.from(q).length >= MIN_QUERY;
  const { data: cats } = await supabase
    .from("categories")
    .select("*, subcategories(*)")
    .eq("is_active", true)
    .order("sort_order");

  const categories = (cats ?? []) as unknown as {
    id: string;
    name: string;
    slug: string;
    icon: string | null;
    image_url?: string | null;
    subcategories: { name: string; slug: string; is_active: boolean; image_url?: string | null }[];
  }[];

  return (
    <div>
      <AppHeader title={tc.title} subtitle={tc.subtitle} />
      <div className="px-5 pb-6 pt-[18px] lg:pt-8">
        <SearchField
          path="/categories"
          initial={q}
          live
          label={tc.searchLabel}
          clearLabel={tc.clear}
          className="mb-[18px] lg:mb-8 lg:max-w-[560px]"
        />

        {searching ? <SearchResults q={q} /> : null}

        {searching ? <h2 className="mb-3 mt-8 text-[17px] font-extrabold tracking-tight">{tc.allCategories}</h2> : null}
        {searching ? null : <h2 className="sr-only">{tc.mainCategories}</h2>}
        {categories.length === 0 ? (
          <StateNote artwork="marketplace"><p>{t.browse.browse.emptyAllTitle}</p></StateNote>
        ) : null}
        <div className="grid grid-cols-2 gap-[13px] lg:grid-cols-4 lg:gap-x-5 lg:gap-y-7">
          {categories.map((c) => {
            const art = categoryImage(c);
            const count = subserviceCards(c.slug, c.subcategories.filter((entry) => entry.is_active), tc.other).length;
            return (
              <Link
                key={c.id}
                href={`/categories/${c.slug}`}
                className="group min-w-0 rounded-lg text-left"
              >
                {art ? (
                  <img
                    {...artImg(art, ART_SIZES.category)}
                    alt=""
                    loading="lazy"
                    className="mb-[7px] block h-auto w-full rounded-lg group-hover:brightness-[.92] lg:mb-2.5 lg:rounded-xl"
                  />
                ) : (
                  <span className="mb-[7px] flex aspect-square w-full items-center justify-center rounded-lg bg-surface-muted group-hover:bg-hover lg:mb-2.5 lg:rounded-xl">
                    <Icon name={c.icon ?? "category"} className="text-[30px]" />
                  </span>
                )}
                <span className="block break-words text-[15px] font-extrabold leading-[1.3] lg:text-[17px]">{c.name}</span>
                <span className="block text-[11px] text-muted-foreground lg:text-[13px]">
                  {count === 1 ? tc.subOne : fill(tc.subMany, { count })}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** What a search on the Services page found: a typo note, service types, then ads. */
async function SearchResults({ q }: { q: string }) {
  const supabase = await createClient();
  const t = await getDictionary();
  const tc = t.browse.categories;
  const [catalog, place, profile] = await Promise.all([
    loadCatalog(supabase, tc.other),
    getBuyerPlace().catch(() => null),
    getCurrentProfile(),
  ]);
  const filters = resolveFilters(await withSavedGender(supabase, { ...EMPTY_FILTERS, q }, profile?.id), catalog, place);
  const result = await searchServicesFriendly(supabase, filters, catalog, place);
  const used = result.correctedTo ?? q;
  const rows = result.rows.slice(0, SHOWN);
  const [covers, saved] = await Promise.all([
    coverPhotos(supabase, rows.map((r) => r.id)),
    profile
      ? supabase.from("saved_services").select("service_id").eq("buyer_id", profile.id).then((r) => r.data)
      : Promise.resolve(null),
  ]);
  const savedIds = new Set((saved ?? []).map((r) => r.service_id as string));
  const cardLabels = { ...t.browse.card, sponsored: t.browse.common.sponsored };

  // Service types whose names match, linking straight to their ads.
  const catById = new Map(catalog.categories.map((c) => [c.id, c]));
  const types = [
    ...catalog.categories
      .filter((c) => nameMatches(c.name, used))
      .map((c) => ({ key: `c:${c.id}`, name: c.name, note: null as string | null, href: `/categories/${c.slug}` })),
    ...catalog.subcategories
      .filter((sub) => sub.id && nameMatches(sub.name, used))
      .map((sub) => {
        const cat = catById.get(sub.category_id);
        return {
          key: `s:${sub.id}`,
          name: sub.name,
          note: cat?.name ?? null,
          href: `/browse?category=${cat?.slug ?? ""}&subcategory=${sub.slug}`,
        };
      }),
  ].slice(0, 8);
  const browseAll = `/browse?q=${encodeURIComponent(used)}`;

  if (!types.length && result.count === 0) {
    return (
      <StateNote artwork="search">
        <p className="font-extrabold text-foreground">{fill(tc.noMatchTitle, { query: q })}</p>
        <p className="mt-1">{tc.noMatchBody}</p>
      </StateNote>
    );
  }

  return (
    <div aria-live="polite">
      {result.correctedTo ? (
        <p className="mb-4 text-sm text-muted-foreground">
          {tc.showingFor} <b className="text-foreground">{result.correctedTo}</b>
        </p>
      ) : null}

      {types.length ? (
        <section className="mb-6">
          <h2 className="mb-2.5 text-[17px] font-extrabold tracking-tight">{tc.servicesFound}</h2>
          <ul className="flex flex-wrap gap-2">
            {types.map((ty) => (
              <li key={ty.key}>
                <Link
                  href={ty.href}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-muted px-4 text-[13px] font-extrabold hover:bg-hover tap active:scale-95"
                >
                  {ty.name}
                  {ty.note ? <span className="font-semibold text-muted-foreground">· {ty.note}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {rows.length ? (
        <section>
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-extrabold tracking-tight">{tc.adsFound}</h2>
            <Link href={browseAll} className="inline-flex min-h-11 items-center gap-1 text-[13px] font-extrabold hover:underline">
              <Icon name="tune" className="text-base" />
              {tc.filterSort}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-[13px] lg:grid-cols-3 lg:gap-5">
            {rows.map((s) => (
              <ServiceCard
                key={s.id}
                id={s.id}
                title={s.title}
                subtitle={s.category?.name}
                price={s.price}
                perHour={s.price_unit === "hour"}
                rating={s.seller?.rating}
                reviews={s.seller?.total_reviews}
                sellerName={s.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                sellerArea={s.location_area}
                sellerAvatar={s.seller?.profile?.avatar_url}
                verified={Boolean(s.seller?.nic_verified)}
                sponsored={result.sponsored.has(s.id)}
                pro={Boolean(s.seller?.plan?.key && s.seller.plan.key !== "starter")}
                art={covers.get(s.id) ?? listingArt(s)}
                saved={savedIds.has(s.id)}
                labels={cardLabels}
              />
            ))}
          </div>
          {result.count > rows.length ? (
            <Link href={browseAll} className={buttonVariants({ variant: "secondary", block: true, className: "mt-4" })}>
              {fill(tc.seeAll, { count: result.count })}
            </Link>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
