import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SaveButton } from "@/components/save-button";
import { categoryArt } from "@/lib/category-art";
import { servicePhotoUrl } from "@/app/(app)/services/photo-url";
import { PackagePicker, type PackageOption } from "./package-picker";
import { PhotoCarousel, type Slide } from "./photo-carousel";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";

type ServiceDetail = {
  id: string;
  title: string;
  description: string;
  location_area: string | null;
  category: { name: string; slug: string } | null;
  seller: {
    id: string;
    rating: number;
    total_reviews: number;
    total_bookings: number;
    nic_verified: boolean;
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
  "flex h-11 w-11 items-center justify-center rounded-full bg-dock text-foreground shadow-card backdrop-blur-sm tap active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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
      "id, title, description, location_area, category:categories(name, slug), seller:seller_profiles(id, rating, total_reviews, total_bookings, nic_verified, created_at, plan:plans(key), profile:profiles(full_name, avatar_url))",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const s = data as unknown as ServiceDetail;

  const profile = await getCurrentProfile();
  const [{ data: savedRow }, { data: pkgData }, { data: reviewData }, { data: photoData }] =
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
        .select("id, rating, comment, created_at, reviewer:profiles(full_name)")
        .eq("service_id", id)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("service_photos")
        .select("path")
        .eq("service_id", id)
        .order("sort_order")
        .order("created_at"),
    ]);
  const isSaved = Boolean(savedRow);
  const packages = (pkgData ?? []) as PackageOption[];
  const reviews = (reviewData ?? []) as unknown as {
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    reviewer: { full_name: string } | null;
  }[];
  const photoPaths = ((photoData ?? []) as { path: string }[]).map((p) => p.path);

  const memberSince = s.seller?.created_at
    ? new Date(s.seller.created_at).getFullYear()
    : new Date().getFullYear();
  const isPro = s.seller?.plan?.key && s.seller.plan.key !== "starter";
  const totalReviews = s.seller?.total_reviews ?? 0;
  const art = categoryArt(s.category?.slug, s.category?.name, s.title);
  const tag = dateTag(locale);

  // The seller's portfolio photos; without any, the category picture.
  const slides: Slide[] = photoPaths.length
    ? photoPaths.map((path, i) => ({
        src: servicePhotoUrl(path),
        alt: fill(ts.photoOf, { n: i + 1, total: photoPaths.length }),
      }))
    : art
      ? [{ src: art, alt: "", position: "center 29%" }]
      : [];

  const overlay = (
    <Overlay
      backLabel={t.browse.browse.title}
      serviceId={s.id}
      isSaved={isSaved}
      pro={isPro ? ts.proSeller : null}
    />
  );

  const reviewList =
    reviews.length > 0 ? (
      <section className="mt-6" aria-labelledby="reviews-title">
        <h2 id="reviews-title" className={`mb-2.5 ${LABEL}`}>
          {fill(ts.reviewsTitle, { count: s.seller?.total_reviews ?? reviews.length })}
        </h2>
        <div className="flex flex-col gap-2.5">
          {reviews.map((r) => (
            <article key={r.id} className="rounded-xl border border-border bg-surface p-3.5">
              <div className="flex items-center gap-2.5">
                <Avatar name={r.reviewer?.full_name} size="sm" className="h-8 w-8 text-[11px]" />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{r.reviewer?.full_name}</b>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                    <Icon name="star" filled className="text-[13px]" />
                    {r.rating}
                  </span>
                </span>
                <time dateTime={r.created_at} className="flex-none text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString(tag, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </time>
              </div>
              {r.comment ? (
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{r.comment}</p>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    ) : null;

  return (
    <div className="pb-6">
      {/* Photos, with back, save and the Pro Seller badge on top */}
      {slides.length ? (
        <PhotoCarousel slides={slides} label={ts.photos}>
          {overlay}
        </PhotoCarousel>
      ) : (
        <div className="relative flex h-[260px] items-center justify-center bg-surface-muted sm:h-[300px]">
          <Icon name="home_repair_service" className="text-[40px] text-muted-foreground" />
          {overlay}
        </div>
      )}

      <div className="px-5">
        {/* Heading */}
        <h1 className="mt-4 text-[31px] leading-tight sm:text-[36px]">{s.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {totalReviews > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Icon name="star" filled className="text-[15px] text-foreground" />
              <b className="text-foreground">{(s.seller?.rating ?? 0).toFixed(1)}</b>
              {totalReviews === 1 ? ts.reviewsOne : fill(ts.reviewsMany, { count: totalReviews })}
            </span>
          ) : null}
          {s.category?.name ? <span>{s.category.name}</span> : null}
          {s.location_area ? (
            <span className="inline-flex items-center gap-1">
              <Icon name="location_on" className="text-[15px]" />
              {s.location_area}
            </span>
          ) : null}
        </div>

        {/* Seller */}
        <Link
          href={s.seller ? `/chats/start?seller=${s.seller.id}` : "#"}
          className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5 tap hover:bg-hover active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar
            avatarUrl={s.seller?.profile?.avatar_url}
            name={s.seller?.profile?.full_name}
            size="md"
          />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <b className="truncate text-base">{s.seller?.profile?.full_name}</b>
              {s.seller?.nic_verified ? (
                <Icon name="verified" label={t.browse.card.verified} className="flex-none text-[15px] text-success" />
              ) : null}
            </span>
            <small className="mt-0.5 block text-xs leading-snug text-muted-foreground">
              {(s.seller?.total_bookings ?? 0) === 1
                ? fill(ts.statsOne, { year: memberSince })
                : fill(ts.statsMany, { count: s.seller?.total_bookings ?? 0, year: memberSince })}
            </small>
          </span>
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted">
            <Icon name="chat" label={ts.chatSeller} className="text-lg" />
          </span>
        </Link>

        {/* About */}
        {s.description ? (
          <section className="mt-6" aria-labelledby="about-title">
            <h2 id="about-title" className={`mb-2 ${LABEL}`}>
              {ts.about}
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{s.description}</p>
          </section>
        ) : null}

        {/* What is included */}
        <section className="mt-4 rounded-xl border border-border bg-surface p-3.5" aria-labelledby="included-title">
          <h2 id="included-title" className={LABEL}>
            {ts.included}
          </h2>
          <ul className="mt-2.5 flex flex-col gap-2">
            {INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
                <Icon name="check_circle" className="mt-px flex-none text-base text-success" />
                {ts[item]}
              </li>
            ))}
          </ul>
        </section>

        {/* Packages, reviews and the Continue bar */}
        {packages.length > 0 ? (
          <PackagePicker serviceId={s.id} packages={packages}>
            {reviewList}
          </PackagePicker>
        ) : (
          <>
            <p className="mt-6 rounded-xl border border-border p-3.5 text-sm text-muted-foreground">
              {ts.noPackages}
            </p>
            {reviewList}
          </>
        )}
      </div>
    </div>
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
      <Link href="/browse" aria-label={backLabel} className={`absolute left-3 top-3 ${OVER}`}>
        <Icon name="arrow_back" className="text-[20px]" />
      </Link>
      <span className="absolute right-3 top-3">
        <SaveButton serviceId={serviceId} initialSaved={isSaved} variant="hero" />
      </span>
      {pro ? (
        <Badge variant="solid" className="absolute bottom-3 left-3 px-2.5 py-1">
          <Icon name="workspace_premium" />
          {pro}
        </Badge>
      ) : null}
    </>
  );
}
