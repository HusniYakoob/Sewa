import { sellingModeBlock } from "@/components/buying-only";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { getBuyerPlace, placeName } from "@/lib/places";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { ServiceCard } from "@/components/service-card";
import { BrowseShell } from "@/components/browse/browse-shell";
import { ClearFiltersButton, ShowMoreButton } from "@/components/browse/results-actions";
import { listingArt } from "@/lib/subcategory-art";
import { coverPhotos } from "@/lib/server/service-covers";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { activeFilterCount, parseFilters } from "./filters";
import { loadCatalog, resolveFilters, searchServicesFriendly, withSavedGender } from "./search";

/**
 * Browse: search and filter the active ads. Everything is read from the
 * address (see ./filters.ts), so a search can be shared and Home, Categories
 * and campaigns can link in with filters. Results are rendered here on the
 * server; BrowseShell only changes the address.
 */
export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const blocked = await sellingModeBlock();
  if (blocked) return blocked;
  const supabase = await createClient();
  const dictionary = getDictionary();
  const [params, t, locale, catalog, place, profile] = await Promise.all([
    searchParams,
    dictionary,
    getLocale(),
    dictionary.then((words) => loadCatalog(supabase, words.browse.categories.other)),
    getBuyerPlace().catch(() => null),
    getCurrentProfile(),
  ]);
  const tb = t.browse.browse;
  const filters = resolveFilters(await withSavedGender(supabase, parseFilters(params), profile?.id), catalog, place);

  const [result, savedRows] = await Promise.all([
    searchServicesFriendly(supabase, filters, catalog, place),
    profile
      ? supabase
          .from("saved_services")
          .select("service_id")
          .eq("buyer_id", profile.id)
          .then((r) => r.data)
      : Promise.resolve(null),
  ]);
  const { rows, count, sponsored, km, nearOk, correctedTo } = result;
  // Distances could not be worked out: show the search as it ran (no Nearest, no distance).
  const shown = nearOk ? filters : { ...filters, km: null, sort: filters.sort === "nearest" ? "recommended" : filters.sort };
  const covers = await coverPhotos(supabase, rows.map((s) => s.id));
  const savedIds = new Set((savedRows ?? []).map((r) => r.service_id as string));
  const cardLabels = { ...t.browse.card, sponsored: t.browse.common.sponsored };

  const category = catalog.categories.find((c) => c.slug === filters.category);
  const subcategory = catalog.subcategories.find(
    (s) => s.category_id === category?.id && s.slug === filters.subcategory,
  );
  const title = subcategory?.name ?? category?.name ?? tb.title;
  const searching = Boolean(shown.q) || activeFilterCount(shown) > 0;
  const distance = (id: string) => {
    const d = km.get(id);
    return d === undefined ? null : fill(t.browse.filters.kmAway, { km: d < 10 ? d.toFixed(1) : Math.round(d) });
  };

  return (
    <div>
      <AppHeader title={title} subtitle={tb.subtitle} backHref="/categories" backLabel={t.nav.services} />

      <BrowseShell
        filters={shown}
        catalog={catalog}
        placeName={place ? placeName(place, locale) : null}
        nearOk={nearOk}
        count={count}
      >
        {rows.length === 0 ? (
          <EmptyState
            icon="search_off"
            artwork={searching ? "search" : "listings"}
            title={searching ? tb.emptyTitle : tb.emptyAllTitle}
            description={searching ? tb.emptyBody : tb.emptyAllBody}
            action={
              searching ? (
                <ClearFiltersButton />
              ) : (
                <Link href="/categories" className={buttonVariants({ variant: "secondary" })}>
                  {tb.emptyAction}
                </Link>
              )
            }
          />
        ) : (
          <>
            {correctedTo ? (
              <p className="mb-3 text-sm text-muted-foreground">
                {t.browse.categories.showingFor} <b className="text-foreground">{correctedTo}</b>
              </p>
            ) : null}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-[13px] lg:grid-cols-3 lg:gap-5">
              {rows.map((s) => {
                const away = distance(s.id);
                return (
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
                    sellerArea={[away, s.location_area].filter(Boolean).join(" · ") || null}
                    sellerAvatar={s.seller?.profile?.avatar_url}
                    verified={Boolean(s.seller?.nic_verified)}
                    sponsored={sponsored.has(s.id)}
                    pro={Boolean(s.seller?.plan?.key && s.seller.plan.key !== "starter")}
                    art={covers.get(s.id) ?? listingArt(s)}
                    saved={savedIds.has(s.id)}
                    labels={cardLabels}
                  />
                );
              })}
            </div>
            {rows.length < count ? <ShowMoreButton /> : null}
          </>
        )}
      </BrowseShell>
    </div>
  );
}
