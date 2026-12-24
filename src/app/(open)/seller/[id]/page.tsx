import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { sellingModeBlock } from "@/components/buying-only";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import { artImg } from "@/lib/art-image";
import { formatLKR } from "@/lib/pricing";
import { coverPhotos } from "@/lib/server/service-covers";
import { listingArt } from "@/lib/subcategory-art";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { portfolioLimit, sellerPhotoUrl, siteUrl } from "@/lib/seller-page";
import type { Metadata } from "next";
import { MarqueeText } from "@/components/ui/marquee-text";
import { BadgeChips } from "@/components/seller/badge-chips";
import { nowMs } from "@/lib/clock";

/** Title, description and photo for links shared to chats and social apps. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { title: "Sewa" };
  const supabase = await createClient();
  const { data } = await supabase
    .from("seller_profiles")
    .select("headline, suspended, profile_public, profile:profiles(full_name, avatar_url)")
    .eq("id", id)
    .maybeSingle();
  const row = data as { headline: string | null; suspended: boolean | null; profile_public: boolean | null; profile: { full_name: string; avatar_url: string | null } | null } | null;
  if (!row || row.suspended || row.profile_public === false) return { title: "Sewa", robots: { index: false } };
  const title = `${row.profile?.full_name || "A Sewa provider"} on Sewa`;
  const description = row.headline || "Book trusted local services in Sri Lanka.";
  const image = row.profile?.avatar_url ?? undefined;
  return { title, description, openGraph: { title, description, url: `${siteUrl()}/seller/${id}`, images: image ? [image] : undefined } };
}

type SellerRow = {
  id: string;
  description: string | null;
  service_areas: string[] | null;
  rating: number;
  badges: string[] | null;
  total_reviews: number;
  total_bookings: number;
  nic_verified: boolean;
  suspended: boolean | null;
  handle: string | null;
  headline: string | null;
  profile_public: boolean | null;
  created_at: string;
  plan: { key: string; portfolio_limit?: number | null } | null;
  profile: { full_name: string; avatar_url: string | null } | null;
};

type ServiceRow = {
  id: string;
  title: string;
  price: number;
  price_unit: "job" | "hour";
  location_area: string | null;
  custom_subcategory: string | null;
  category: { name: string; slug: string } | null;
  subcategory: { name: string; slug: string; image_url?: string | null } | null;
};

/** Section label: small, extra bold, upper case, muted (as on a service). */
const LABEL = "text-[11px] font-extrabold uppercase text-muted-foreground lg:text-[13px]";

/**
 * A seller's public page, opened from the seller card on a service: who
 * they are, their numbers, bio, areas, live services and latest reviews.
 * No chat or phone here; contact opens only once a booking is confirmed.
 * The seller sees their own page with an Edit Profile button.
 */
export default async function SellerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const blocked = await sellingModeBlock({ ownSellerId: id });
  if (blocked) return blocked;

  const supabase = await createClient();
  const [t, locale, me, mine] = await Promise.all([
    getDictionary(),
    getLocale(),
    getCurrentProfile(),
    getCurrentSellerProfile(),
  ]);
  const w = t.browse.sellerPage;

  const { data } = await supabase
    .from("seller_profiles")
    .select(
      "id, description, service_areas, rating, total_reviews, total_bookings, nic_verified, suspended, handle, headline, profile_public, badges, created_at, plan:plans(key, portfolio_limit), profile:profiles(full_name, avatar_url)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const seller = data as unknown as SellerRow;
  const own = mine?.id === seller.id;
  // A paused seller is hidden from buyers; they and the console still see it.
  if (seller.suspended && !own && me?.role !== "admin") notFound();
  // A private profile shows a short note to others; their ads stay bookable.
  if (seller.profile_public === false && !own && me?.role !== "admin") {
    return (
      <div className="pb-24 lg:pb-12">
        <AppHeader title={w.title} backHref="/categories" backLabel={t.nav.services} />
        <div className="mx-auto max-w-md px-5 py-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted">
            <Icon name="lock" className="text-[22px]" />
          </span>
          <h2 className="mt-4 text-[22px]">{t.sp.card.privateTitle}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t.sp.card.privateBody}</p>
        </div>
      </div>
    );
  }

  const photoLimit = portfolioLimit(seller.plan?.key, seller.plan?.portfolio_limit);
  const [{ data: serviceData }, { data: reviewData }, { data: photoData }] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, title, price, price_unit, location_area, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*)",
      )
      .eq("seller_id", seller.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase
      .from("reviews")
      .select("id, rating, comment, created_at, reply, reviewer:profiles(full_name), service:services(title)")
      .eq("seller_id", seller.id)
      .is("hidden_at", null)
      .lte("visible_at", new Date(nowMs()).toISOString())
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("seller_photos")
      .select("id, path, caption")
      .eq("seller_id", seller.id)
      .order("sort_order", { ascending: true })
      .limit(photoLimit),
  ]);
  const workPhotos = ((photoData ?? []) as { id: string; path: string; caption: string | null }[]).map((p) => ({
    id: p.id,
    url: sellerPhotoUrl(p.path),
    caption: p.caption,
  }));
  const services = (serviceData ?? []) as unknown as ServiceRow[];
  const reviews = (reviewData ?? []) as unknown as {
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    reply: string | null;
    reviewer: { full_name: string } | null;
    service: { title: string } | null;
  }[];
  const covers = await coverPhotos(supabase, services.map((s) => s.id));

  const name = seller.profile?.full_name || t.browse.common.sewaPro;
  const year = new Date(seller.created_at).getFullYear();
  const isPro = Boolean(seller.plan?.key && seller.plan.key !== "starter");
  const areas = seller.service_areas ?? [];
  const backHref = from && /^[0-9a-f-]{36}$/i.test(from) ? `/service/${from}` : own ? "/account" : "/categories";
  const backLabel = from ? t.common.back : own ? t.nav.account : t.nav.services;

  const stats = [
    {
      label: w.rating,
      value: seller.total_reviews > 0 ? Number(seller.rating).toFixed(1) : t.browse.card.newSeller,
      star: seller.total_reviews > 0,
    },
    { label: w.reviews, value: String(seller.total_reviews), star: false },
    { label: w.jobs, value: String(seller.total_bookings), star: false },
  ];

  return (
    <div className="pb-24 lg:pb-12">
      <AppHeader title={w.title} backHref={backHref} backLabel={backLabel} />

      <div className="mx-auto px-5 pt-4 lg:max-w-[880px] lg:pt-8">
        {/* Who they are: one solid panel on the watercolour, photo included */}
        <section className="card-texture rounded-xl border border-border p-2.5 lg:p-3.5">
          <div className="texture-plate p-3.5 lg:p-5">
            <div className="flex items-center gap-3.5">
              <Avatar avatarUrl={seller.profile?.avatar_url} name={name} size="lg" className="photo-ring" />
              <div className="min-w-0 flex-1">
                <h1 className="flex items-center gap-1.5 text-[21px] leading-tight lg:text-[26px]">
                  <span className="min-w-0 break-words">{name}</span>
                  {seller.nic_verified ? (
                    <Icon name="verified" label={t.browse.card.verified} className="flex-none text-[18px] text-success" />
                  ) : null}
                </h1>
                {seller.headline ? (
                  <p className="mt-0.5 text-[13px] leading-snug lg:text-sm">{seller.headline}</p>
                ) : null}
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground lg:text-sm">
                  <span>{fill(w.memberSince, { year })}</span>
                  {isPro ? <Badge variant="success">{t.browse.service.proSeller}</Badge> : null}
                </p>
              </div>
            </div>

            <BadgeChips badges={seller.badges} t={t} className="mt-3" />

            <dl className="mt-3.5 grid grid-cols-3 gap-2">
              {stats.map((s) => (
                <div key={s.label} className="rounded-[10px] bg-surface-muted px-2.5 py-2.5 text-center">
                  <dt className="text-[11px] font-extrabold text-muted-foreground">{s.label}</dt>
                  <dd className="mt-0.5 inline-flex items-center gap-1 text-[17px] font-extrabold">
                    {s.star ? <Icon name="star" filled className="star-on text-[14px]" /> : null}
                    {s.star ? <span className="rating-num">{s.value}</span> : s.value}
                  </dd>
                </div>
              ))}
            </dl>

            {own ? (
              <div className="mt-3.5 border-t border-border pt-3.5">
                <p className="text-xs text-muted-foreground">{w.yours}</p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Link href="/seller-profile" className={buttonVariants({ block: true })}>
                    <Icon name="edit" />
                    {w.edit}
                  </Link>
                  <Link href="/seller-profile/share" className={buttonVariants({ variant: "outline", block: true })}>
                    <Icon name="share" />
                    {t.sp.hub.share}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* About */}
        <section className="mt-6" aria-labelledby="seller-about">
          <h2 id="seller-about" className={`mb-2 ${LABEL}`}>
            {w.about}
          </h2>
          {seller.description ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground lg:text-[15px]">
              {seller.description}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{own ? w.noAboutYours : w.noAbout}</p>
          )}
        </section>

        {/* Areas */}
        {areas.length > 0 ? (
          <section className="mt-6" aria-labelledby="seller-areas">
            <h2 id="seller-areas" className={`mb-2.5 ${LABEL}`}>
              {w.areas}
            </h2>
            <ul className="flex flex-wrap gap-1.5">
              {areas.map((a) => (
                <li
                  key={a}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface-muted px-3 text-xs font-extrabold"
                >
                  <Icon name="location_on" className="text-[14px]" />
                  {a}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Work photos */}
        {workPhotos.length > 0 ? (
          <section className="mt-6" aria-labelledby="seller-photos">
            <h2 id="seller-photos" className={`mb-2.5 ${LABEL}`}>
              {t.sp.card.workPhotos}
            </h2>
            <ul className="grid grid-cols-3 gap-2 lg:grid-cols-4">
              {workPhotos.map((p, i) => (
                <li key={p.id} className="aspect-square overflow-hidden rounded-lg bg-surface-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.url}
                    alt={p.caption || `${t.sp.card.workPhotos} ${i + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Services */}
        <section className="mt-7" aria-labelledby="seller-services">
          <h2 id="seller-services" className={`mb-2.5 ${LABEL}`}>
            {w.services}
          </h2>
          {services.length > 0 ? (
            <ul className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
              {services.map((s) => {
                const art = covers.get(s.id) ?? listingArt(s);
                return (
                  <li key={s.id}>
                    <Link
                      href={`/service/${s.id}`}
                      className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5 tap hover:border-border-strong active:scale-[.99]"
                    >
                      <span className="h-16 w-16 flex-none overflow-hidden rounded-[10px] bg-surface-muted">
                        {art ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img {...artImg(art, "64px")} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center">
                            <Icon name="home_repair_service" className="text-[22px] text-muted-foreground" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="line-clamp-2 text-sm leading-snug">{s.title}</b>
                        <MarqueeText className="mt-0.5 text-xs text-muted-foreground">
                          {[s.category?.name, s.location_area].filter(Boolean).join(" · ")}
                        </MarqueeText>
                        <span className="mt-1 block text-[13px] font-extrabold">
                          <span className="text-[11px] text-muted-foreground">{t.browse.card.from} </span>
                          {formatLKR(s.price).replace(/\.00$/, "")}
                          {s.price_unit === "hour" ? (
                            <span className="text-[11px] text-muted-foreground"> {t.browse.card.perHour}</span>
                          ) : null}
                        </span>
                      </span>
                      <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <StateNote artwork="listings" size={48} className="rounded-xl border border-border">
              <p>{w.noServices}</p>
            </StateNote>
          )}
        </section>

        {/* Reviews */}
        <section className="mt-7" aria-labelledby="seller-reviews">
          <h2 id="seller-reviews" className={`mb-2.5 ${LABEL}`}>
            {w.reviewsTitle}
          </h2>
          {reviews.length > 0 ? (
            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
              {reviews.map((r) => (
                <article key={r.id} className="rounded-xl border border-border bg-surface p-3.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.reviewer?.full_name} size="sm" className="h-8 w-8 text-[11px]" />
                    <span className="min-w-0 flex-1">
                      <MarqueeText className="text-sm font-bold">{r.reviewer?.full_name}</MarqueeText>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                        <Icon name="star" filled className="star-on text-[13px]" />
                        {r.rating}
                      </span>
                    </span>
                    <time dateTime={r.created_at} className="flex-none text-xs text-muted-foreground">
                      {formatDate(r.created_at, locale)}
                    </time>
                  </div>
                  {r.service?.title ? (
                    <MarqueeText className="mt-2 text-[11px] font-extrabold text-muted-foreground">{r.service.title}</MarqueeText>
                  ) : null}
                  {r.comment ? (
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{r.comment}</p>
                  ) : null}
                  {r.reply ? (
                    <div className="mt-2.5 rounded-lg bg-surface-muted px-3 py-2">
                      <p className="text-[11px] font-extrabold">{fill(t.ratings.replyFrom, { name: name.split(" ")[0] })}</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                        {r.reply}
                      </p>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          ) : (
            <StateNote artwork="reviews" size={48} className="rounded-xl border border-border">
              <p>{t.browse.service.noReviews}</p>
            </StateNote>
          )}
        </section>
      </div>
    </div>
  );
}
