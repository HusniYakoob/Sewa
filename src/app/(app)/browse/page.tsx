import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { AppHeader } from "@/components/nav/app-header";
import { ServiceCard } from "@/components/service-card";
import { categoryArt } from "@/lib/category-art";
import { coverPhotos } from "@/lib/server/service-covers";
import { sponsoredServiceIds } from "@/lib/server/sponsored";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

type BrowseService = {
  id: string;
  title: string;
  price: number;
  location_area: string | null;
  category: { name: string; slug: string } | null;
  seller: {
    rating: number;
    nic_verified: boolean;
    total_reviews: number;
    plan: { key: string } | null;
    profile: { full_name: string; avatar_url: string | null } | null;
  } | null;
};

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; subcategory?: string }>;
}) {
  const { category, subcategory } = await searchParams;
  const supabase = await createClient();
  const t = await getDictionary();
  const tb = t.browse.browse;

  let categoryId: string | undefined;
  let categoryName = tb.title;
  if (category) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id, name")
      .eq("slug", category)
      .maybeSingle();
    categoryId = cat?.id;
    categoryName = cat?.name ?? categoryName;
  }

  let subcategoryId: string | undefined;
  if (subcategory) {
    const { data: sub } = await supabase
      .from("subcategories")
      .select("id, name")
      .eq("slug", subcategory)
      .maybeSingle();
    subcategoryId = sub?.id;
    if (sub?.name) categoryName = sub.name;
  }

  let query = supabase
    .from("services")
    .select(
      "id, title, price, location_area, category:categories(name, slug), seller:seller_profiles(rating, nic_verified, total_reviews, plan:plans(key), profile:profiles(full_name, avatar_url))",
    )
    .eq("status", "active");

  if (subcategoryId) query = query.eq("subcategory_id", subcategoryId);
  else if (categoryId) query = query.eq("category_id", categoryId);

  // Ranked by rating, reviews and reliability (strikes lower an ad), with up
  // to two boosted ads from this list shown first and marked Sponsored.
  const { data } = await query
    .order("rank_score", { ascending: false })
    .order("rating", { ascending: false })
    .limit(100);
  const ranked = (data ?? []) as unknown as BrowseService[];
  const boosted = new Set(await sponsoredServiceIds());
  const sponsored = ranked.filter((s) => boosted.has(s.id)).slice(0, 2);
  const sponsoredIds = new Set(sponsored.map((s) => s.id));
  const services = [...sponsored, ...ranked.filter((s) => !sponsoredIds.has(s.id))];
  const covers = await coverPhotos(supabase, services.map((s) => s.id));

  const profile = await getCurrentProfile();
  const { data: savedRows } = profile
    ? await supabase.from("saved_services").select("service_id").eq("buyer_id", profile.id)
    : { data: null };
  const savedIds = new Set((savedRows ?? []).map((r) => r.service_id));
  const cardLabels = { ...t.browse.card, sponsored: t.browse.common.sponsored };

  return (
    <div>
      <AppHeader
        title={categoryName}
        subtitle={tb.subtitle}
        backHref="/categories"
        backLabel={t.nav.services}
      />

      <div className="px-5 pb-6 pt-[18px] lg:pt-8">
        {/* Computer: the search box and the filters in one row above the grid */}
        <div className="lg:flex lg:items-center lg:gap-4">
          <div className="flex min-h-[49px] items-center gap-[9px] rounded-xl border border-border bg-surface-muted px-3 lg:w-[380px] lg:flex-none">
            <Icon name="search" className="text-lg" />
            <span className="flex-1 text-sm text-muted-foreground">{tb.search}</span>
          </div>

          <div className="my-3 flex flex-wrap gap-[7px] lg:my-0">
            <span className="inline-flex min-h-[41px] items-center gap-1.5 rounded-full bg-brand px-[13px] py-[7px] text-xs font-extrabold text-brand-foreground">
              {tb.recommended}
              <Icon name="expand_more" className="text-[15px]" />
            </span>
            <span className="inline-flex min-h-[41px] items-center rounded-full bg-surface-muted px-[13px] py-[7px] text-xs font-extrabold">
              {tb.price}
            </span>
            <span className="inline-flex min-h-[41px] items-center rounded-full bg-surface-muted px-[13px] py-[7px] text-xs font-extrabold">
              {tb.rating}
            </span>
            <span className="inline-flex min-h-[41px] items-center gap-1.5 rounded-full bg-surface-muted px-[13px] py-[7px] text-xs font-extrabold">
              <Icon name="verified" className="text-[15px]" />
              {tb.verifiedOnly}
            </span>
          </div>
        </div>

        <p className="mb-3 text-xs font-bold text-muted-foreground lg:mb-4 lg:mt-6 lg:text-[13px]">
          {services.length === 1 ? tb.countOne : fill(tb.countMany, { count: services.length })}
        </p>
        {services.length === 0 ? (
          <EmptyState
            icon="search_off"
            title={tb.emptyTitle}
            description={tb.emptyBody}
            action={
              <Link href="/categories" className={buttonVariants({ variant: "secondary" })}>
                {tb.emptyAction}
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-[13px] lg:grid-cols-4 lg:gap-5">
            {services.map((s) => (
              <ServiceCard
                key={s.id}
                id={s.id}
                title={s.title}
                subtitle={s.category?.name}
                price={s.price}
                rating={s.seller?.rating}
                reviews={s.seller?.total_reviews}
                sellerName={s.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                sellerArea={s.location_area}
                sellerAvatar={s.seller?.profile?.avatar_url}
                verified={Boolean(s.seller?.nic_verified)}
                sponsored={sponsoredIds.has(s.id)}
                pro={Boolean(s.seller?.plan?.key && s.seller.plan.key !== "starter")}
                art={covers.get(s.id) ?? categoryArt(s.category?.slug, s.category?.name, s.title)}
                saved={savedIds.has(s.id)}
                labels={cardLabels}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
