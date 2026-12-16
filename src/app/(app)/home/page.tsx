/* eslint-disable @next/next/no-img-element */
import { StateArtwork, StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { Socials } from "@/components/legal/socials";
import { ServiceCard } from "@/components/service-card";
import { HomeBar } from "@/components/nav/home-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { BackToTop } from "./back-to-top";
import { CampaignCarousel } from "./campaign-carousel";
import { SearchField } from "@/components/search/search-field";
import { getBuyerPlace, placeAreaFilter, toOption } from "@/lib/places";
import {
  categoryImage,
  CAMPAIGN_ART,
  CAMPAIGN_DESKTOP_ART,
} from "@/lib/category-art";
import { listingArt } from "@/lib/subcategory-art";
import { coverPhotos } from "@/lib/server/service-covers";
import { sponsoredServiceIds } from "@/lib/server/sponsored";
import { getSellerBalance } from "@/lib/wallet";
import { formatLKR } from "@/lib/pricing";
import type { BookingStatus } from "@/lib/supabase/types";
import { getDictionary, getLocale } from "@/i18n/server";
import {
  fill,
  formatDate,
  formatDateTime,
  formatTime,
  slAddDays,
  slAddMonths,
  slDayKey,
  slDayStart,
} from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { ART_SIZES, artImg } from "@/lib/art-image";
import { servicesNear } from "../browse/search";

/** The Sewa difference: three reasons, each opening where it is explained. */
const DIFFERENCE = [
  {
    href: "/categories",
    icon: "verified_user",
    title: (t: Dictionary) => t.browse.home.promoTrustTitle,
    body: (t: Dictionary) => t.browse.home.promoTrustBody,
  },
  {
    href: "/refund-policy",
    icon: "shield",
    title: (t: Dictionary) => t.browse.home.promoPayTitle,
    body: (t: Dictionary) => t.browse.home.promoPayBody,
  },
  {
    href: "/help",
    icon: "support_agent",
    title: (t: Dictionary) => t.account.menu.help,
    body: (t: Dictionary) => t.account.menuNote.help,
  },
] as const;

/** The link columns at the end of Home. */
const FOOTER_LINKS = [
  {
    title: "footerExplore",
    links: [
      { href: "/categories", label: (t: Dictionary) => t.nav.services },
      { href: "/help", label: (t: Dictionary) => t.browse.home.guideTitle },
      {
        href: "/become-seller",
        label: (t: Dictionary) => t.browse.home.promoSellerTitle,
      },
      { href: "/tasks/new", label: (t: Dictionary) => t.nav.postTaskLabel },
    ],
  },
  {
    title: "footerSupport",
    links: [
      { href: "/help", label: (t: Dictionary) => t.account.menu.help },
      {
        href: "/help/report",
        label: (t: Dictionary) => t.account.report.title,
      },
      { href: "/safety", label: (t: Dictionary) => t.account.help.safety },
      {
        href: "/refund-policy",
        label: (t: Dictionary) => t.account.help.refundPolicy,
      },
    ],
  },
  {
    title: "footerLegal",
    links: [
      { href: "/terms", label: (t: Dictionary) => t.account.help.terms },
      { href: "/privacy", label: (t: Dictionary) => t.account.help.privacy },
      {
        href: "/community-guidelines",
        label: (t: Dictionary) => t.account.help.guidelines,
      },
    ],
  },
] as const;

const GUIDE_STEPS = [
  { title: "guideFindTitle", body: "guideFindBody", art: "search" },
  { title: "guideBookTitle", body: "guideBookBody", art: "bookings" },
  { title: "guidePayTitle", body: "guidePayBody", art: "earnings" },
] as const;

/** Wallet tiles in Wise-style colour pairs: available, pending, paid out. */
const WALLET_PAIRS = ["pair-green", "pair-yellow", "pair-blue"];

const DISCOVERY_CATEGORIES = ["moving", "gardening", "ac-repair", "pet-care"];

const GIG_SELECT =
  "id, title, price, price_unit, location_area, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*), seller:seller_profiles(id, rating, total_reviews, nic_verified, plan:plans(key), profile:profiles(full_name, avatar_url))";

type GigRow = {
  id: string;
  title: string;
  price: number;
  price_unit: string;
  location_area: string | null;
  category: { name: string; slug: string } | null;
  subcategory: { name: string; slug: string; image_url?: string | null } | null;
  custom_subcategory: string | null;
  seller: {
    id?: string;
    rating: number;
    total_reviews: number;
    nic_verified: boolean;
    plan: { key: string } | null;
    profile: { full_name: string; avatar_url: string | null } | null;
  } | null;
};

function greetingFor(hour: number, t: Dictionary) {
  if (hour < 12) return t.browse.home.morning;
  if (hour < 17) return t.browse.home.afternoon;
  return t.browse.home.evening;
}

/** Section heading with the round arrow button (Design V2 "section-top"). */
function SectionTop({
  title,
  href,
  label,
  flush,
}: {
  title: string;
  href?: string;
  label?: string;
  flush?: boolean;
}) {
  return (
    <div
      className={`${flush ? "" : "mb-[11px] "}flex items-center justify-between gap-3`}
    >
      <h2 className="text-[23px] lg:text-[28px]">{title}</h2>
      {href ? (
        <Link
          href={href}
          aria-label={label}
          className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted hover:bg-hover"
        >
          <Icon name="arrow_forward" className="text-lg" />
        </Link>
      ) : null}
    </div>
  );
}

export default async function HomePage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const t = await getDictionary();
  const locale = await getLocale();
  const isSeller = profile?.active_context === "seller";
  const firstName = profile?.full_name?.split(" ")[0] || t.browse.home.noName;
  const th = t.browse.home;

  if (isSeller) {
    return (
      <SellerHome
        firstName={firstName}
        name={profile?.full_name}
        avatarUrl={profile?.avatar_url}
      />
    );
  }

  const { data: catData } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  const categories = (catData ?? []) as {
    id: string;
    name: string;
    slug: string;
    icon: string | null;
    image_url?: string | null;
  }[];
  const repair = categories.find(
    (c) => c.slug === "handyman" || c.slug === "carpentry",
  );

  const { data: activeRow } = await supabase
    .from("bookings")
    .select("id, status, service:services(title)")
    .eq("buyer_id", profile?.id ?? "")
    .in("status", ["in_progress", "arrived"])
    .order("scheduled_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const active = activeRow as unknown as {
    id: string;
    status: BookingStatus;
    service: { title: string } | null;
  } | null;

  const { data: upRow } = await supabase
    .from("bookings")
    .select(
      "id, scheduled_at, seller:seller_profiles(profile:profiles(full_name, avatar_url))",
    )
    .eq("buyer_id", profile?.id ?? "")
    .eq("status", "accepted")
    .gte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const upcoming = upRow as unknown as {
    id: string;
    scheduled_at: string;
    seller: {
      profile: { full_name: string; avatar_url: string | null } | null;
    } | null;
  } | null;

  // The place chosen with the Location pill: the nearest ads lead (ads with
  // a place, by distance), then ads whose typed area names the place, then
  // the best of the rest, so Home is never empty because of the choice.
  // Before migration 0019 runs, services_near fails and the typed area
  // alone decides.
  const place = await getBuyerPlace();
  const [{ data: gigData }, near, { data: localData }] = await Promise.all([
    supabase
      .from("services")
      .select(GIG_SELECT)
      .eq("status", "active")
      .order("rank_score", { ascending: false })
      .order("rating", { ascending: false })
      .limit(4),
    place
      ? servicesNear(supabase, place, null, 4)
      : Promise.resolve({ data: null, error: null }),
    place
      ? supabase
          .from("services")
          .select(GIG_SELECT)
          .eq("status", "active")
          .or(placeAreaFilter(place))
          .order("rank_score", { ascending: false })
          .order("rating", { ascending: false })
          .limit(4)
      : Promise.resolve({ data: null }),
  ]);
  const nearIds = near.error
    ? []
    : ((near.data ?? []) as { id: string }[]).map((r) => r.id).filter(Boolean);
  const { data: nearData } = nearIds.length
    ? await supabase
        .from("services")
        .select(GIG_SELECT)
        .eq("status", "active")
        .in("id", nearIds)
    : { data: null };
  const nearRows = new Map(
    ((nearData ?? []) as unknown as GigRow[]).map((g) => [g.id, g]),
  );
  const ranked: GigRow[] = [];
  for (const g of [
    ...nearIds.map((id) => nearRows.get(id)),
    ...((localData ?? []) as unknown as GigRow[]),
    ...((gigData ?? []) as unknown as GigRow[]),
  ]) {
    if (g && ranked.length < 4 && !ranked.some((r) => r.id === g.id))
      ranked.push(g);
  }
  // One boosted ad leads the row, marked Sponsored (only while boosts are on).
  const boostedIds = await sponsoredServiceIds(1);
  let sponsoredId: string | null = null;
  let gigs = ranked;
  if (boostedIds.length) {
    const { data: boostedRow } = await supabase
      .from("services")
      .select(GIG_SELECT)
      .eq("status", "active")
      .in("id", boostedIds)
      .limit(1)
      .maybeSingle();
    if (boostedRow) {
      const row = boostedRow as unknown as GigRow;
      sponsoredId = row.id;
      gigs = [row, ...ranked.filter((g) => g.id !== row.id)].slice(0, 4);
    }
  }
  const covers = await coverPhotos(
    supabase,
    gigs.map((g) => g.id),
  );

  const { data: savedRows } = profile
    ? await supabase
        .from("saved_services")
        .select("service_id")
        .eq("buyer_id", profile.id)
    : { data: null };
  const savedIds = new Set((savedRows ?? []).map((r) => r.service_id));

  // "Top pros" ranks by the seller's own rating, not the gig's. Dedupe by
  // seller so the same pro does not show twice from two of their gigs.
  const seenSellers = new Set<string>();
  const topPros = [...gigs]
    .sort((a, b) => (b.seller?.rating ?? 0) - (a.seller?.rating ?? 0))
    .filter((g) => {
      const name = g.seller?.profile?.full_name;
      if (!name || seenSellers.has(name)) return false;
      seenSellers.add(name);
      return true;
    })
    .slice(0, 6);

  const hour = new Date().toLocaleString("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Colombo",
  });
  const cardLabels = { ...t.browse.card, sponsored: t.browse.common.sponsored };
  const byTask = DISCOVERY_CATEGORIES.flatMap(
    (slug) => categories.find((category) => category.slug === slug) ?? [],
  );

  return (
    <div
      id="home-top"
      tabIndex={-1}
      className="px-5 pb-6 pt-4 sm:pt-6 lg:pb-10 lg:pt-10"
    >
      <HomeBar
        name={profile?.full_name}
        avatarUrl={profile?.avatar_url}
        context="buyer"
        place={place ? toOption(place) : null}
      />
      {/* Computer: greeting and search on the left, the campaign on the right,
          then every category in one row. Phone: one column, as in the app. */}
      <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-x-12">
        {/* Intro */}
        <div className="lg:col-start-1 lg:row-start-1">
          {/* Bigger screens: the Location pill sits here (the phone has it in the top row). */}
          <p className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground lg:text-[13px]">
            {fill(th.greetingName, {
              greeting: greetingFor(Number(hour), t),
              name: firstName,
            })}
          </p>
          <h1 className="font-display display-lg mt-1.5 lg:mt-3 lg:max-w-[560px]">
            {th.headline}
          </h1>

          <SearchField
            path="/categories"
            label={th.search}
            clearLabel={t.browse.categories.clear}
            hints={[th.searchHint1, th.searchHint2, th.searchHint3]}
            className="mt-3 lg:mt-7 lg:max-w-[520px]"
          />
        </div>

        {/* Category tiles: four on the phone, up to eight in one row on a computer */}
        {categories.length > 0 ? (
          <nav
            aria-label={th.browseByCategory}
            className="my-[15px] grid grid-cols-4 gap-2 lg:col-span-2 lg:row-start-2 lg:mb-0 lg:mt-10 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr lg:gap-3"
          >
            {categories.slice(0, 8).map((c, i) => {
              const art = categoryImage(c);
              return (
                <Link
                  key={c.id}
                  href={`/categories/${c.slug}`}
                  className={`group min-w-0 rounded-lg text-center text-[11px] font-extrabold leading-[1.3] lg:text-[13px] ${i >= 4 ? "hidden lg:block" : ""}`}
                >
                  {art ? (
                    <img
                      {...artImg(art, ART_SIZES.homeTile)}
                      alt=""
                      className="mb-[5px] block h-auto w-full rounded-lg group-hover:brightness-[.92]"
                    />
                  ) : (
                    <span className="mb-[5px] flex aspect-square w-full items-center justify-center rounded-lg bg-surface-muted group-hover:bg-hover">
                      <Icon
                        name={c.icon ?? "category"}
                        className="text-[22px] lg:text-[28px]"
                      />
                    </span>
                  )}
                  <span className="block break-words">{c.name}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}

        <CampaignCarousel
          label={th.campaigns}
          className="lg:col-start-2 lg:row-start-1"
          slides={[
            {
              artwork: CAMPAIGN_ART.marketplace,
              desktopArtwork: CAMPAIGN_DESKTOP_ART.marketplace,
              href: "/categories",
              kicker: th.marketplaceKicker,
              title: th.marketplaceTitle,
              description: th.marketplaceBody,
              action: th.exploreServices,
            },
            {
              artwork: CAMPAIGN_ART.repair,
              desktopArtwork: CAMPAIGN_DESKTOP_ART.repair,
              href: repair ? `/browse?category=${repair.slug}` : "/categories",
              kicker: th.repairKicker,
              title: th.repairTitle,
              description: th.repairBody,
              action: th.repairAction,
            },
            {
              artwork: CAMPAIGN_ART.payment,
              desktopArtwork: CAMPAIGN_DESKTOP_ART.payment,
              href: "/help",
              kicker: th.payKicker,
              title: th.payTitle,
              description: th.payBody,
              action: th.payAction,
            },
            {
              artwork: CAMPAIGN_ART.trusted,
              desktopArtwork: CAMPAIGN_DESKTOP_ART.trusted,
              href: "/categories",
              kicker: th.trustKicker,
              title: th.trustTitle,
              description: th.trustBody,
              action: th.trustAction,
            },
            {
              artwork: CAMPAIGN_ART.seller,
              desktopArtwork: CAMPAIGN_DESKTOP_ART.seller,
              href: "/become-seller",
              kicker: th.sellerKicker,
              title: th.sellerTitle,
              description: th.sellerBody,
              action: th.sellerAction,
            },
          ]}
        />
      </div>

      {/* Active job */}
      {active ? (
        <Link
          href={`/booking/${active.id}`}
          className="mt-[22px] flex items-center gap-3 rounded-xl border border-border bg-surface p-3 hover:bg-formula lg:mt-10 lg:p-4"
        >
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <Icon name="cleaning_services" className="text-lg" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-sm">
              {fill(th.activeJob, {
                title: active.service?.title ?? t.browse.common.job,
              })}
            </b>
            <small className="block text-xs text-muted-foreground">
              {th.viewPins}
            </small>
          </span>
          <Badge variant="info">{t.status[active.status]}</Badge>
          <Icon
            name="chevron_right"
            className="text-lg text-muted-foreground"
          />
        </Link>
      ) : null}

      {/* Featured service ads */}
      <section className="mt-[22px] lg:mt-12">
        <SectionTop title={th.featured} href="/browse" label={th.seeAll} />
        {gigs.length === 0 ? (
          <EmptyState
            icon="search_off"
            artwork="marketplace"
            title={th.noGigs}
          />
        ) : (
          <div className="grid grid-cols-1 gap-[13px] sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {gigs.map((g) => (
              <ServiceCard
                key={g.id}
                id={g.id}
                title={g.title}
                subtitle={g.category?.name}
                price={g.price}
                perHour={g.price_unit === "hour"}
                rating={g.seller?.rating}
                reviews={g.seller?.total_reviews}
                sellerName={
                  g.seller?.profile?.full_name ?? t.browse.common.sewaPro
                }
                sellerArea={g.location_area}
                sellerAvatar={g.seller?.profile?.avatar_url}
                verified={Boolean(g.seller?.nic_verified)}
                sponsored={g.id === sponsoredId}
                pro={Boolean(
                  g.seller?.plan?.key && g.seller.plan.key !== "starter",
                )}
                art={covers.get(g.id) ?? listingArt(g)}
                saved={savedIds.has(g.id)}
                labels={cardLabels}
              />
            ))}
          </div>
        )}
      </section>

      {/* Featured sellers: watercolour cards, the photo in a white ring */}
      {topPros.length > 0 ? (
        <section className="mt-10 lg:mt-14">
          <SectionTop title={th.topPros} />
          <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0">
            {topPros.map((g) => {
              const sellerName =
                g.seller?.profile?.full_name ?? t.browse.common.sewaPro;
              return (
                <li
                  key={g.id}
                  className="w-[210px] flex-none snap-start lg:w-auto"
                >
                  <Link
                    href={
                      g.seller?.id
                        ? `/seller/${g.seller.id}`
                        : `/service/${g.id}`
                    }
                    className="card-texture block h-full rounded-xl border border-border p-2 tap hover:border-border-strong active:scale-[.99]"
                  >
                    <span className="texture-plate flex h-full flex-col items-center px-3 pb-3 pt-4 text-center">
                      <Avatar
                        avatarUrl={g.seller?.profile?.avatar_url}
                        name={sellerName}
                        size="lg"
                        className="photo-ring"
                      />
                      <span className="mt-2.5 flex max-w-full items-center gap-1">
                        <b className="truncate text-[15px]">{sellerName}</b>
                        {g.seller?.nic_verified ? (
                          <Icon
                            name="verified"
                            label={t.browse.card.verified}
                            className="flex-none text-sm text-success"
                          />
                        ) : null}
                      </span>
                      <small className="mt-0.5 block max-w-full truncate text-xs text-muted-foreground">
                        {g.category?.name ?? g.title}
                      </small>
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-extrabold">
                        <Icon name="star" filled className="text-[12px]" />
                        {(g.seller?.total_reviews ?? 0) > 0
                          ? `${Number(g.seller?.rating ?? 0).toFixed(1)} (${g.seller?.total_reviews})`
                          : t.browse.card.newSeller}
                      </span>
                      <span className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-full border border-control text-[13px] font-extrabold text-control">
                        {th.viewProfile}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {byTask.length > 0 ? (
        <section className="mt-10 lg:mt-14">
          <SectionTop
            title={th.discoverTitle}
            href="/categories"
            label={th.exploreServices}
          />
          <p className="mb-4 max-w-[56ch] text-sm leading-relaxed text-muted-foreground">
            {th.discoverBody}
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            {byTask.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group min-w-0 overflow-hidden rounded-xl border border-border bg-surface hover:border-border-strong"
              >
                <img
                  {...artImg(categoryImage(category), ART_SIZES.category)}
                  alt=""
                  loading="lazy"
                  className="block h-auto w-full group-hover:brightness-[.95]"
                />
                <span className="flex min-h-12 items-center justify-between gap-2 px-3 py-2 text-[13px] font-extrabold lg:px-4 lg:text-sm">
                  {category.name}
                  <Icon
                    name="chevron_right"
                    className="text-base text-muted-foreground"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card-texture mt-10 rounded-2xl border border-border p-2.5 lg:mt-14 lg:p-3.5">
        <div className="texture-plate mb-2.5 py-1 pl-4 pr-1.5 lg:pl-5">
          <SectionTop
            title={th.guideTitle}
            href="/help"
            label={th.payAction}
            flush
          />
        </div>
        <ol className="grid gap-2.5 sm:grid-cols-3">
          {GUIDE_STEPS.map((step) => (
            <li
              key={step.title}
              className="texture-plate flex items-center gap-3 p-3 sm:flex-col sm:items-start lg:p-4"
            >
              <StateArtwork name={step.art} size={52} />
              <div>
                <h3 className="text-sm font-extrabold">{th[step.title]}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {th[step.body]}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Upcoming */}
      {upcoming ? (
        <section className="mt-[22px]">
          <SectionTop title={th.upcoming} href="/bookings" label={th.seeAll} />
          <Link
            href={`/booking/${upcoming.id}`}
            className="card-texture block rounded-xl border border-border p-2.5 hover:border-border-strong"
          >
            <span className="texture-plate flex items-center gap-3 px-3 py-2.5">
              <Avatar
                avatarUrl={upcoming.seller?.profile?.avatar_url}
                name={upcoming.seller?.profile?.full_name}
                size="md"
                className="photo-ring"
              />
              <span className="min-w-0 flex-1">
                <b className="block text-sm">
                  {upcoming.seller?.profile?.full_name ??
                    t.browse.common.sewaPro}
                </b>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Icon name="calendar_month" className="text-[13px]" />
                    {formatDate(upcoming.scheduled_at, locale, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Icon name="schedule" className="text-[13px]" />
                    {formatTime(upcoming.scheduled_at, locale)}
                  </span>
                </span>
              </span>
              <Badge variant="success">{t.status.accepted}</Badge>
              <Icon
                name="chevron_right"
                className="text-lg text-muted-foreground"
              />
            </span>
          </Link>
        </section>
      ) : null}

      {/* Earn with Sewa */}
      <section className="mt-10 flex items-center gap-4 rounded-2xl bg-brand-tint p-4 text-brand-tint-foreground lg:mt-14 lg:p-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] lg:text-[24px]">{th.sellerCta}</h2>
          <p className="mt-1 text-[13px] leading-relaxed opacity-85 lg:text-sm">
            {th.sellerCtaBody}
          </p>
          <Link
            href="/become-seller"
            className={buttonVariants({ size: "sm", className: "mt-3" })}
          >
            {th.sellerCtaAction}
            <Icon name="arrow_forward" className="text-base" />
          </Link>
        </div>
        <StateArtwork name="providers" size={88} className="flex-none" />
      </section>

      {/* The Sewa difference */}
      <section className="mt-10 lg:mt-14">
        <SectionTop title={th.whyTitle} />
        <ul className="grid gap-2.5 sm:grid-cols-3 lg:gap-4">
          {DIFFERENCE.map((d) => (
            <li key={d.href}>
              <Link
                href={d.href}
                className="flex h-full items-start gap-3 rounded-xl border border-border bg-surface p-3.5 hover:border-border-strong sm:flex-col lg:p-5"
              >
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand-tint text-brand-tint-foreground">
                  <Icon name={d.icon} className="text-lg" />
                </span>
                <span className="min-w-0">
                  <b className="block text-sm">{d.title(t)}</b>
                  <small className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {d.body(t)}
                  </small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* The end of Home, as apps close a long page: who we are, where to go, back to top */}
      <footer className="mt-12 rounded-2xl bg-surface-muted px-5 pb-5 pt-6 lg:mt-16 lg:px-8 lg:pt-8">
        <div className="lg:flex lg:items-start lg:justify-between lg:gap-10">
          <div className="lg:max-w-[300px]">
            <Logo size={26} />
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {t.sp.card.tagline}
            </p>
            <Socials className="mt-4 flex flex-wrap gap-2" />
          </div>
          <nav
            aria-label={th.footerExplore}
            className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:mt-0 lg:flex-1"
          >
            {FOOTER_LINKS.map((col) => (
              <div key={col.title}>
                <h2 className="text-[12px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">
                  {th[col.title]}
                </h2>
                <ul className="mt-1.5">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        className="inline-flex min-h-10 items-center text-[13px] font-extrabold hover:underline"
                      >
                        {l.label(t)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} Sewa. All rights reserved.
          </p>
          <BackToTop label={th.backToTop} />
        </div>
      </footer>
    </div>
  );
}

const UPCOMING_STATUSES: BookingStatus[] = [
  "pending",
  "accepted",
  "arrived",
  "in_progress",
];

async function SellerHome({
  firstName,
  name,
  avatarUrl,
}: {
  firstName: string;
  name?: string | null;
  avatarUrl?: string | null;
}) {
  const supabase = await createClient();
  const seller = await getCurrentSellerProfile();
  const t = await getDictionary();
  const locale = await getLocale();
  const tt = t.browse.sellerHome;
  const sellerId = seller?.id ?? "";
  // Seller Profile steps: photo, headline, about, areas and one work photo.
  const { count: workPhotos } = await supabase
    .from("seller_photos")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", sellerId);
  const profileSteps = [
    Boolean(avatarUrl),
    Boolean((seller as { headline?: string | null } | null)?.headline?.trim()),
    Boolean(seller?.description?.trim()),
    (seller?.service_areas?.length ?? 0) > 0,
    (workPhotos ?? 0) > 0,
  ];
  const profilePercent = Math.round(
    (profileSteps.filter(Boolean).length / profileSteps.length) * 100,
  );

  // Days and months are Sri Lanka days, whatever clock the server keeps.
  const todayKey = slDayKey();
  const monthStart = slDayStart(slAddMonths(todayKey, 0));
  const lastMonthStart = slDayStart(slAddMonths(todayKey, -1));
  const weekStartKey = slAddDays(todayKey, -6);
  const weekStart = slDayStart(weekStartKey);

  const [
    { data: earningsRows },
    { data: lastMonthRows },
    { data: weekRows },
    { count: adCount },
    { data: currentPlan },
    { data: recentJobs },
    { data: paidRows },
    { data: upcomingRows },
    balance,
  ] = await Promise.all([
    supabase
      .from("wallet_entries")
      .select("amount")
      .eq("seller_id", sellerId)
      .eq("type", "earning")
      .gte("created_at", monthStart.toISOString()),
    supabase
      .from("wallet_entries")
      .select("amount")
      .eq("seller_id", sellerId)
      .eq("type", "earning")
      .gte("created_at", lastMonthStart.toISOString())
      .lt("created_at", monthStart.toISOString()),
    supabase
      .from("wallet_entries")
      .select("amount, created_at")
      .eq("seller_id", sellerId)
      .eq("type", "earning")
      .gte("created_at", weekStart.toISOString()),
    supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", sellerId),
    seller?.plan_id
      ? supabase
          .from("plans")
          .select("key")
          .eq("id", seller.plan_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("bookings")
      .select(
        "id, total_charged, seller_net, final_seller_net, completed_at, service:services(title)",
      )
      .eq("seller_id", sellerId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(3),
    supabase
      .from("payouts")
      .select("amount")
      .eq("seller_id", sellerId)
      .eq("status", "completed"),
    supabase
      .from("bookings")
      .select("id, status, scheduled_at, paid_at, service:services(title)")
      .eq("seller_id", sellerId)
      .in("status", UPCOMING_STATUSES)
      .order("scheduled_at", { ascending: true })
      .limit(6),
    getSellerBalance(supabase, sellerId),
  ]);

  const monthEarnings = (earningsRows ?? []).reduce(
    (sum, r) => sum + Number(r.amount),
    0,
  );
  const lastMonthEarnings = (lastMonthRows ?? []).reduce(
    (sum, r) => sum + Number(r.amount),
    0,
  );
  const trendPct =
    lastMonthEarnings > 0
      ? Math.round(
          ((monthEarnings - lastMonthEarnings) / lastMonthEarnings) * 100,
        )
      : null;
  const paidTotal = (paidRows ?? []).reduce(
    (sum, r) => sum + Number(r.amount),
    0,
  );
  const adsCount = adCount ?? 0;
  const upgrade = currentPlan?.key !== "business";
  const recent = (recentJobs ?? []) as unknown as {
    id: string;
    total_charged: number;
    seller_net: number;
    final_seller_net: number | null;
    completed_at: string | null;
    service: { title: string } | null;
  }[];
  // Requests show only once the customer has paid (same rule as the Jobs list).
  const upcomingWork = (
    (upcomingRows ?? []) as unknown as {
      id: string;
      status: BookingStatus;
      scheduled_at: string;
      paid_at: string | null;
      service: { title: string } | null;
    }[]
  )
    .filter((b) => b.status !== "pending" || Boolean(b.paid_at))
    .slice(0, 3);

  const dayBuckets = Array.from({ length: 7 }, (_, i) => {
    const key = slAddDays(weekStartKey, i);
    return { key, date: slDayStart(key), total: 0 };
  });
  for (const row of weekRows ?? []) {
    const key = slDayKey(row.created_at);
    const idx = dayBuckets.findIndex((b) => b.key === key);
    if (idx >= 0) dayBuckets[idx].total += Number(row.amount);
  }
  const maxDay = Math.max(1, ...dayBuckets.map((b) => b.total));
  const weekTotal = dayBuckets.reduce((s, b) => s + b.total, 0);
  const today = dayBuckets[dayBuckets.length - 1];
  const hour = new Date().toLocaleString("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Colombo",
  });

  const wallet = [
    {
      icon: "account_balance",
      label: tt.available,
      value: balance.available,
      note: tt.availableNote,
    },
    {
      icon: "schedule",
      label: tt.pending,
      value: balance.held,
      note: tt.heldNote,
    },
    { icon: "check", label: tt.paid, value: paidTotal, note: tt.paidNote },
  ];

  const stats = [
    {
      icon: "task_alt",
      label: tt.jobsCompleted,
      value: String(seller?.total_bookings ?? 0),
    },
    {
      icon: "star",
      label: tt.rating,
      value:
        (seller?.total_reviews ?? 0) > 0
          ? Number(seller?.rating ?? 0).toFixed(1)
          : t.browse.card.newSeller,
    },
    { icon: "campaign", label: tt.activeAds, value: String(adsCount) },
    {
      icon: "verified_user",
      label: tt.nicStatus,
      value: seller?.nic_verified ? tt.verified : tt.pending,
    },
  ];

  const statusBadge = (s: BookingStatus) =>
    s === "pending" ? (
      <Badge variant="warning">{tt.newRequest}</Badge>
    ) : s === "accepted" ? (
      <Badge variant="success">{t.status.accepted}</Badge>
    ) : (
      <Badge variant="info">{t.status[s]}</Badge>
    );

  const adLinks = [
    {
      href: "/services",
      icon: "campaign",
      label: tt.myServiceAds,
      sub: tt.adsSub,
    },
    { href: "/bookings", icon: "event", label: t.nav.jobs, sub: tt.jobsSub },
    {
      href: "/earnings",
      icon: "account_balance_wallet",
      label: t.nav.wallet,
      sub: tt.walletSub,
    },
    {
      href: "/verify-nic",
      icon: "verified_user",
      label: tt.verification,
      sub: tt.verificationSub,
    },
    ...(upgrade
      ? [
          {
            href: "/plans",
            icon: "crown",
            label: tt.viewPlans,
            sub: tt.upgrade,
          },
        ]
      : []),
  ];

  return (
    <div className="px-5 pb-6 pt-4 sm:pt-6 lg:pb-10 lg:pt-10">
      <HomeBar name={name} avatarUrl={avatarUrl} context="seller" />
      {profilePercent < 100 ? (
        <Link
          href="/seller-profile"
          className="mb-[17px] flex items-center gap-3 rounded-xl bg-brand-tint p-3 text-brand-tint-foreground hover:bg-brand-tint-hover lg:mb-6 lg:max-w-[560px] lg:p-4"
        >
          <ProgressDonut percent={profilePercent} />
          <span className="min-w-0 flex-1">
            <b className="block text-sm leading-snug">{tt.profileTitle}</b>
            <small className="block text-xs opacity-80">
              {fill(tt.profileBody, { percent: profilePercent })}
            </small>
          </span>
          <Icon name="chevron_right" className="text-lg" />
        </Link>
      ) : null}
      {/* Header */}
      <div className="mb-[17px] flex flex-wrap items-center justify-between gap-3 lg:mb-8">
        <div className="min-w-[min(100%,200px)] flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">
            {fill(t.browse.home.greetingName, {
              greeting: greetingFor(Number(hour), t),
              name: firstName,
            })}
          </p>
          <h1 className="font-display display-md mt-1.5">{tt.title}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground lg:text-[15px]">
            {tt.subtitle}
          </p>
        </div>
        <Link
          href="/services/new"
          className={buttonVariants({
            className: "flex-none whitespace-nowrap px-3",
          })}
        >
          <Icon name="add" />
          {tt.createAd}
        </Link>
      </div>

      {/* Wallet snapshot */}
      <Link
        href="/earnings"
        className="mb-[13px] grid grid-cols-3 gap-[9px] lg:mb-4 lg:gap-4"
      >
        {wallet.map((w, i) => (
          <span
            key={w.label}
            className={cn(
              "grid min-w-0 gap-[3px] rounded-xl px-2 py-2 sm:px-3 sm:py-2.5 lg:gap-1 lg:p-5",
              WALLET_PAIRS[i],
            )}
          >
            <span className="flex h-[31px] w-[31px] items-center justify-center rounded-full bg-current/10">
              <Icon name={w.icon} className="text-[17px]" />
            </span>
            <span className="text-[11px] font-extrabold [overflow-wrap:anywhere] lg:text-[13px]">
              {w.label}
            </span>
            <b className="text-[16px] leading-[1.1] tracking-[-.05em] [overflow-wrap:anywhere] sm:text-[22px] lg:text-[30px]">
              {formatLKR(w.value).replace(/\.00$/, "")}
            </b>
            <small className="text-[10px] opacity-80 [overflow-wrap:anywhere] lg:text-[12px]">
              {w.note}
            </small>
          </span>
        ))}
      </Link>

      {/* Computer: the income chart beside the four stats */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-stretch lg:gap-4">
        {/* Earnings overview: last 7 days */}
        <section className="rounded-xl border border-border bg-surface p-[13px] lg:p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[17px] sm:text-[19px]">{tt.myIncome}</h2>
              <p className="mt-[3px] text-[11px] text-muted-foreground">
                {tt.last7}
              </p>
            </div>
          </div>
          <div className="mb-[7px] mt-3.5 flex items-end justify-between gap-2">
            <p className="text-[30px] font-extrabold leading-none tracking-[-.06em] sm:text-[36px]">
              {formatLKR(weekTotal).replace(/\.00$/, "")}
            </p>
          </div>
          <div className="mb-0.5 mt-2 flex justify-between gap-1 text-xs text-muted-foreground">
            <span>
              {formatDate(today.date, locale, {
                day: "numeric",
                month: "short",
              })}
            </span>
            <strong className="text-foreground">
              {formatLKR(today.total)}
            </strong>
          </div>
          <div className="relative flex gap-[5px] pt-[3px]">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-[3px] h-[117px]"
            >
              {[0, 1, 2, 3].map((n) => (
                <span
                  key={n}
                  className="absolute inset-x-0 h-px bg-border"
                  style={{ top: `${n * 30 + 29}px` }}
                />
              ))}
            </div>
            {dayBuckets.map((b, i) => {
              const isToday = i === dayBuckets.length - 1;
              return (
                <div
                  key={i}
                  className={
                    isToday
                      ? "relative grid min-w-0 flex-1 gap-[5px] px-[3px] pt-1 text-center text-[10px] font-extrabold text-foreground"
                      : "relative grid min-w-0 flex-1 gap-[5px] px-[3px] pt-1 text-center text-[10px] text-muted-foreground"
                  }
                >
                  <span className="flex h-[113px] items-end justify-center">
                    <span
                      className={
                        isToday
                          ? "w-[min(34px,88%)] rounded-[5px_5px_1px_1px] bg-paid"
                          : "w-[min(34px,88%)] rounded-[5px_5px_1px_1px] bg-brand/45"
                      }
                      style={{
                        height: `${Math.max(3, (b.total / maxDay) * 113)}px`,
                      }}
                    />
                  </span>
                  <span>
                    {formatDate(b.date, locale, { weekday: "short" })}
                    <span className="sr-only">: {formatLKR(b.total)}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-2.5">
            <span className="text-xs text-muted-foreground">
              {tt.earningsMonth}
            </span>
            <span className="text-sm font-extrabold">
              {formatLKR(monthEarnings)}
            </span>
            {trendPct !== null ? (
              <span className="flex w-full items-center gap-1.5 text-[11.5px] text-muted-foreground">
                <Icon
                  name={trendPct >= 0 ? "trending_up" : "trending_down"}
                  className="text-sm text-foreground"
                />
                {fill(tt.trend, {
                  change: `${trendPct >= 0 ? "+" : ""}${trendPct}%`,
                })}
              </span>
            ) : null}
          </div>
        </section>

        {/* Stats */}
        <div className="mt-3 grid grid-cols-2 gap-[9px] sm:grid-cols-4 lg:mt-0 lg:grid-cols-2 lg:gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-border bg-surface p-3 lg:flex lg:flex-col lg:justify-center lg:p-5"
            >
              <span className="flex h-[31px] w-[31px] items-center justify-center rounded-full bg-surface-muted">
                <Icon name={s.icon} className="text-[17px]" />
              </span>
              <p className="mt-2 text-[11px] font-extrabold text-muted-foreground">
                {s.label}
              </p>
              <p className="mt-0.5 text-[19px] font-extrabold leading-tight [overflow-wrap:anywhere] lg:text-[24px]">
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <Link
        href="/tasks/near"
        className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-surface p-3 hover:bg-formula lg:mt-4 lg:p-4"
      >
        <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
          <Icon name="briefcase" className="text-lg" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-sm">{t.tasks.nearTitle}</b>
          <small className="block text-xs text-muted-foreground">
            {t.tasks.nearSub}
          </small>
        </span>
        <Icon name="chevron_right" className="text-lg text-muted-foreground" />
      </Link>

      {/* Computer: upcoming work beside recent payouts */}
      <div
        className={cn(
          recent.length > 0 && "lg:grid lg:grid-cols-2 lg:items-start lg:gap-4",
        )}
      >
        {/* Upcoming work */}
        <section className="mt-3 rounded-xl border border-border bg-surface p-[13px] lg:mt-4 lg:p-5">
          <h2 className="mb-2 text-[17px] sm:text-[19px]">{tt.upcomingWork}</h2>
          {upcomingWork.length === 0 ? (
            <StateNote artwork="bookings" className="border-t border-border">
              <p>{tt.noUpcoming}</p>
            </StateNote>
          ) : (
            <div className="border-t border-border">
              {upcomingWork.map((b) => (
                <Link
                  key={b.id}
                  href={`/booking/${b.id}`}
                  className="flex min-h-[58px] items-center gap-3 border-b border-border py-2.5 hover:bg-formula"
                >
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon
                      name={b.status === "pending" ? "work" : "calendar_month"}
                      className="text-lg"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm">
                      {b.service?.title ?? t.browse.common.job}
                    </b>
                    <small className="block text-xs text-muted-foreground">
                      {formatDateTime(b.scheduled_at, locale, {
                        day: "numeric",
                        month: "long",
                      })}
                    </small>
                  </span>
                  {statusBadge(b.status)}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent payouts */}
        {recent.length > 0 ? (
          <section className="mt-3 rounded-xl border border-border bg-surface p-[13px] lg:mt-4 lg:p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-[17px] sm:text-[19px]">{tt.recentPayouts}</h2>
              <Link
                href="/earnings"
                className="inline-flex min-h-11 items-center text-[13px] font-extrabold underline underline-offset-4"
              >
                {t.browse.home.seeAll}
              </Link>
            </div>
            <div className="border-t border-border">
              {recent.map((r) => (
                <div
                  key={r.id}
                  className="flex min-h-[58px] items-center gap-3 border-b border-border py-2.5"
                >
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                    <Icon name="add_card" className="text-lg" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm">
                      {r.service?.title ?? t.browse.common.job}
                    </b>
                    <small className="block text-xs text-muted-foreground">
                      {r.completed_at
                        ? formatDate(r.completed_at, locale, {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })
                        : ""}
                    </small>
                  </span>
                  <span className="text-sm font-extrabold tabular-nums">
                    {formatLKR(r.final_seller_net ?? r.seller_net)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Your ads */}
      <section className="mt-3 rounded-xl border border-border bg-surface p-[13px] lg:mt-4 lg:p-5">
        <h2 className="mb-2 text-[17px] sm:text-[19px]">{tt.yourAds}</h2>
        <div className="border-t border-border lg:grid lg:grid-cols-2 lg:gap-x-8">
          {adLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="flex min-h-[58px] items-center gap-3 border-b border-border py-2.5 hover:bg-formula"
            >
              <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                <Icon name={l.icon} className="text-lg" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-sm">{l.label}</b>
                <small className="block text-xs text-muted-foreground">
                  {l.sub}
                </small>
              </span>
              <Icon
                name="chevron_right"
                className="text-lg text-muted-foreground"
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/** A small ring that fills as the share goes up, the number in the middle. */
function ProgressDonut({ percent }: { percent: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <span
      className="relative flex h-11 w-11 flex-none items-center justify-center"
      aria-hidden
    >
      <svg
        viewBox="0 0 44 44"
        className="absolute inset-0 h-full w-full -rotate-90"
      >
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.15}
          strokeWidth={5}
        />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={`${(percent / 100) * c} ${c}`}
        />
      </svg>
      <span className="text-[11px] font-extrabold">{percent}%</span>
    </span>
  );
}
