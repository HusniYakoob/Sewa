import { sellingModeBlock } from "@/components/buying-only";
import { StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { BackLink } from "@/components/nav/nav-history";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SaveButton } from "@/components/save-button";
import { listingArt } from "@/lib/subcategory-art";
import { servicePhotoUrl } from "@/app/(app)/services/photo-url";
import { BookingCard, PackageChoice, PackagePicker, type PackageOption } from "./package-picker";
import { PhotoCarousel, type Slide } from "./photo-carousel";
import { REVIEW_COLUMNS, ReviewsSection, summarise, type ReviewItem } from "./reviews-section";
import { nowMs } from "@/lib/clock";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill } from "@/i18n/format";
import type { Metadata } from "next";
import { siteUrl } from "@/lib/seller-page";
import { MarqueeText } from "@/components/ui/marquee-text";
import { BadgeChips } from "@/components/seller/badge-chips";

/** Title, description and picture for links shared to chats and social apps. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { title: "Sewa" };
  const supabase = await createClient();
  const [{ data }, { data: photo }] = await Promise.all([
    supabase.from("services").select("title, description, location_area").eq("id", id).maybeSingle(),
    supabase.from("service_photos").select("path").eq("service_id", id).order("sort_order").limit(1).maybeSingle(),
  ]);
  if (!data) return { title: "Sewa", robots: { index: false } };
  const row = data as { title: string; description: string | null; location_area: string | null };
  const title = `${row.title} on Sewa`;
  const text = (row.description ?? "").replace(/\s+/g, " ").trim();
  const description = text.length > 155 ? `${text.slice(0, 152)}...` : text || "Book trusted local services in Sri Lanka.";
  const image = photo ? servicePhotoUrl((photo as { path: string }).path) : undefined;
  return {
    title,
    description,
    openGraph: { title, description, url: `${siteUrl()}/service/${id}`, images: image ? [image] : undefined },
  };
}

type ServiceDetail = {
  id: string;
  title: string;
  description: string;
  location_area: string | null;
  price_unit: "job" | "hour";
  min_hours: number | null;
  category: { name: string; slug: string } | null;
  subcategory: { name: string; slug: string; image_url?: string | null } | null;
  custom_subcategory: string | null;
  seller: {
    id: string;
    rating: number;
    total_reviews: number;
    total_bookings: number;
    nic_verified: boolean;
    badges: string[] | null;
    created_at: string;
    plan: { key: string } | null;
    profile: { full_name: string; avatar_url: string | null } | null;
  } | null;
};

const INCLUDED = ["included1", "included2", "included3"] as const;

/** Section label: small, extra bold, upper case, muted. */
const LABEL = "text-[11px] font-extrabold uppercase text-muted-foreground";

/** Round button over the photo (same look as the save button's hero style). */
const OVER =
  "flex h-11 w-11 items-center justify-center rounded-full bg-surface text-foreground shadow-card tap active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const ts = t.browse.service;
  const { data } = await supabase
    .from("services")
    .select(
      "id, title, description, location_area, price_unit, min_hours, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*), seller:seller_profiles(id, rating, total_reviews, total_bookings, nic_verified, badges, created_at, plan:plans(key), profile:profiles(full_name, avatar_url))",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const s = data as unknown as ServiceDetail;
  const blocked = await sellingModeBlock({ ownSellerId: s.seller?.id ?? null });
  if (blocked) return blocked;

  const profile = await getCurrentProfile();
  const shownBefore = new Date(nowMs()).toISOString();
  const [{ data: savedRow }, { data: pkgData }, { data: reviewData }, { data: photoData }, { data: ratingData }] =
    await Promise.all([
      profile
        ? supabase
            .from("saved_services")
            .select("service_id")
            .eq("buyer_id", profile.id)
            .eq("service_id", id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("service_packages")
        .select("id, tier, name, description, price, price_unit, delivery_days")
        .eq("service_id", id)
        .order("sort_order"),
      supabase
        .from("reviews")
        .select(REVIEW_COLUMNS)
        .eq("service_id", id)
        .is("hidden_at", null)
        .lte("visible_at", shownBefore)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("service_photos")
        .select("path")
        .eq("service_id", id)
        .order("sort_order")
        .order("created_at"),
      supabase
        .from("reviews")
        .select("rating")
        .eq("service_id", id)
        .is("hidden_at", null)
        .lte("visible_at", shownBefore)
        .limit(5000),
    ]);
  const isSaved = Boolean(savedRow);
  const packages = (pkgData ?? []) as PackageOption[];
  const reviews = (reviewData ?? []) as unknown as ReviewItem[];
  const ratings = ((ratingData ?? []) as { rating: number }[]).map((r) => Number(r.rating));
  const summary = summarise(ratings);
  const photoPaths = ((photoData ?? []) as { path: string }[]).map((p) => p.path);

  const memberSince = s.seller?.created_at
    ? new Date(s.seller.created_at).getFullYear()
    : new Date().getFullYear();
  const isPro = s.seller?.plan?.key && s.seller.plan.key !== "starter";
  const art = listingArt(s);

  // The seller's portfolio photos; without any, the category picture.
  const slides: Slide[] = photoPaths.length
    ? photoPaths.map((path, i) => ({
        src: servicePhotoUrl(path),
        alt: fill(ts.photoOf, { n: i + 1, total: photoPaths.length }),
      }))
    : art
      ? [{ src: art, alt: "" }]
      : [];

  const overlay = (
    <Overlay
      backLabel={t.browse.browse.title}
      serviceId={s.id}
      isSaved={isSaved}
      pro={isPro ? ts.proSeller : null}
    />
  );

  const reviewList = (
    <ReviewsSection
      serviceId={s.id}
      ratings={ratings}
      latest={reviews.slice(0, 4)}
      t={t}
      locale={locale}
      replyLabel={fill(t.ratings.replyFrom, { name: s.seller?.profile?.full_name?.split(" ")[0] ?? t.browse.common.sewaPro })}
    />
  );

  return (
    <PackageChoice serviceId={s.id} minHours={s.price_unit === "hour" ? Number(s.min_hours ?? 1) : null} packages={packages}>
      {/* Computer: photos and the service on the left, the booking card on the
          right, staying in view. Phone: one column with the Continue bar. */}
      <div className="pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-12 lg:px-5 lg:pb-12 lg:pt-8">
        <div className="min-w-0">
          {/* Photos, with back, save and the Pro Seller badge on top */}
          {slides.length ? (
            <PhotoCarousel slides={slides} label={ts.photos}>
              {overlay}
            </PhotoCarousel>
          ) : (
            <div className="relative flex h-[260px] items-center justify-center bg-surface-muted sm:h-[300px] lg:h-[480px] lg:rounded-xl">
              <Icon name="home_repair_service" className="text-[40px] text-muted-foreground" />
              {overlay}
            </div>
          )}

          <div className="px-5 lg:px-0">
            {/* Heading */}
            <h1 className="mt-4 text-[31px] leading-tight sm:text-[36px] lg:mt-7 lg:text-[44px]">{s.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground lg:mt-3 lg:text-[15px]">
              {summary.count > 0 ? (
                <a href="#reviews" className="inline-flex items-center gap-1 hover:underline">
                  <Icon name="star" filled className="star-on text-[15px]" />
                  <b className="rating-num">{summary.average.toFixed(1)}</b>
                  {summary.count === 1 ? ts.reviewsOne : fill(ts.reviewsMany, { count: summary.count })}
                </a>
              ) : null}
              {s.category?.name ? <span>{s.category.name}</span> : null}
              {s.location_area ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="location_on" className="text-[15px]" />
                  {s.location_area}
                </span>
              ) : null}
            </div>

            {/* Seller. No chat here: buyer and seller can message only once a booking is confirmed. */}
            {s.seller ? (
              <Link
                href={`/seller/${s.seller.id}?from=${s.id}`}
                aria-label={fill(t.browse.sellerPage.open, { name: s.seller.profile?.full_name ?? t.browse.common.sewaPro })}
                className="card-texture mt-4 block rounded-xl border border-border p-2.5 tap hover:border-border-strong active:scale-[.99] lg:mt-6 lg:max-w-[560px] lg:p-3"
              >
                <span className="texture-plate flex items-center gap-3 px-3 py-2.5">
                  <Avatar
                    avatarUrl={s.seller.profile?.avatar_url}
                    name={s.seller.profile?.full_name}
                    size="md"
                    className="photo-ring"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <MarqueeText className="text-base font-bold">{s.seller.profile?.full_name}</MarqueeText>
                      {s.seller.nic_verified ? (
                        <Icon name="verified" label={t.browse.card.verified} className="flex-none text-[15px] text-success" />
                      ) : null}
                    </span>
                    <small className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                      {(s.seller.total_bookings ?? 0) === 1
                        ? fill(ts.statsOne, { year: memberSince })
                        : fill(ts.statsMany, { count: s.seller.total_bookings ?? 0, year: memberSince })}
                    </small>
                  </span>
                  <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
                </span>
              </Link>
            ) : null}
            {s.seller ? <BadgeChips badges={s.seller.badges} t={t} className="mt-2.5 lg:max-w-[560px]" /> : null}

            {/* About */}
            {s.description ? (
              <section className="mt-6 lg:mt-10" aria-labelledby="about-title">
                <h2 id="about-title" className={`mb-2 ${LABEL} lg:mb-3 lg:text-[13px]`}>
                  {ts.about}
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground lg:max-w-[680px] lg:text-[15px]">
                  {s.description}
                </p>
              </section>
            ) : null}

            {/* What is included */}
            <section
              className="mt-4 rounded-xl border border-border bg-surface p-3.5 lg:mt-6 lg:p-5"
              aria-labelledby="included-title"
            >
              <h2 id="included-title" className={`${LABEL} lg:text-[13px]`}>
                {ts.included}
              </h2>
              <ul className="mt-2.5 flex flex-col gap-2 lg:grid lg:grid-cols-3 lg:gap-4">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
                    <Icon name="check_circle" className="mt-px flex-none text-base text-success" />
                    {ts[item]}
                  </li>
                ))}
              </ul>
            </section>

            {/* Packages, reviews and the Continue bar (on a computer, the booking card instead) */}
            {packages.length > 0 ? (
              <PackagePicker>{reviewList}</PackagePicker>
            ) : (
              <>
                <StateNote artwork="packages" size={48} className="mt-6 rounded-xl border border-border lg:hidden">
                  <p>{ts.noPackages}</p>
                </StateNote>
                {reviewList}
              </>
            )}
          </div>
        </div>

        <aside className="hidden lg:sticky lg:top-[100px] lg:block">
          <BookingCard noPackages={ts.noPackages} />
        </aside>
      </div>
    </PackageChoice>
  );
}

/** Back and save buttons in the top corners of the photo, Pro Seller badge at the bottom left. */
function Overlay({
  backLabel,
  serviceId,
  isSaved,
  pro,
}: {
  backLabel: string;
  serviceId: string;
  isSaved: boolean;
  pro: string | null;
}) {
  return (
    <>
      <BackLink href="/browse" label={backLabel} className={`absolute left-3 top-3 ${OVER}`}>
        <Icon name="arrow_back" className="text-[20px]" />
      </BackLink>
      <span className="absolute right-3 top-3">
        <SaveButton serviceId={serviceId} initialSaved={isSaved} variant="hero" />
      </span>
      {pro ? (
        <Badge variant="solid" className="absolute bottom-3 left-3 px-2.5 py-1">
          <Icon name="crown" />
          {pro}
        </Badge>
      ) : null}
    </>
  );
}
