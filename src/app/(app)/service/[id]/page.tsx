/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SaveButton } from "@/components/save-button";
import { categoryArt } from "@/lib/category-art";
import { PackagePicker, type PackageOption } from "./package-picker";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";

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

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const t = await getDictionary();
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
  const { data: savedRow } = profile
    ? await supabase
        .from("saved_services")
        .select("service_id")
        .eq("buyer_id", profile.id)
        .eq("service_id", id)
        .maybeSingle()
    : { data: null };
  const isSaved = Boolean(savedRow);

  const { data: pkgData } = await supabase
    .from("service_packages")
    .select("id, tier, name, description, price, price_unit")
    .eq("service_id", id)
    .order("sort_order");
  const packages = (pkgData ?? []) as PackageOption[];

  const { data: reviewData } = await supabase
    .from("reviews")
    .select("id, rating, comment, created_at, reviewer:profiles(full_name)")
    .eq("service_id", id)
    .order("created_at", { ascending: false })
    .limit(5);
  const reviews = (reviewData ?? []) as unknown as {
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    reviewer: { full_name: string } | null;
  }[];

  const memberSince = s.seller?.created_at
    ? new Date(s.seller.created_at).getFullYear()
    : new Date().getFullYear();
  const isPro = s.seller?.plan?.key && s.seller.plan.key !== "starter";
  const totalReviews = s.seller?.total_reviews ?? 0;
  const art = categoryArt(s.category?.slug, s.category?.name, s.title);

  return (
    <div className="px-5 pb-6 pt-4">
      <div className="mb-2 flex items-center justify-between gap-2.5">
        <Link href="/browse" aria-label={t.browse.browse.title}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted transition-colors hover:bg-hover active:scale-95">
          <Icon name="arrow_back" className="text-[20px]" />
        </Link>
      </div>

      {/* Cover */}
      <div className="relative">
        {art ? (
          <img
            src={art}
            alt=""
            className="h-[218px] w-full rounded-xl bg-surface-muted object-cover"
            style={{ objectPosition: "center 29%" }}
          />
        ) : (
          <span className="flex h-[218px] w-full items-center justify-center rounded-xl bg-surface-muted">
            <Icon name="home_repair_service" className="text-[40px] text-muted-foreground" />
          </span>
        )}
        <span className="absolute right-2.5 top-2.5">
          <SaveButton serviceId={s.id} initialSaved={isSaved} variant="hero" />
        </span>
      </div>

      {/* Heading */}
      <div className="mt-4">
        {s.category?.name || isPro ? (
          <div className="flex flex-wrap gap-1.5">
            {s.category?.name ? <Badge>{s.category.name}</Badge> : null}
            {isPro ? (
              <Badge variant="brand">
                <Icon name="workspace_premium" />
                {ts.proSeller}
              </Badge>
            ) : null}
          </div>
        ) : null}
        <h1 className="my-[7px] text-[31px] sm:text-[36px]">{s.title}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {totalReviews > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Icon name="star" filled className="text-[15px] text-foreground" />
              <b className="text-foreground">{(s.seller?.rating ?? 0).toFixed(1)}</b>
              {totalReviews === 1 ? ts.reviewsOne : fill(ts.reviewsMany, { count: totalReviews })}
            </span>
          ) : null}
          {s.location_area ? (
            <span className="inline-flex items-center gap-1">
              <Icon name="location_on" className="text-[15px]" />
              {s.location_area}
            </span>
          ) : null}
        </div>
      </div>

      {/* Provider */}
      <Link
        href={s.seller ? `/chats/start?seller=${s.seller.id}` : "#"}
        className="mt-[15px] flex items-center gap-2.5 rounded-2xl border border-border bg-surface p-2.5 hover:bg-formula"
      >
        <Avatar
          avatarUrl={s.seller?.profile?.avatar_url}
          name={s.seller?.profile?.full_name}
          size="md"
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <b className="text-base">{s.seller?.profile?.full_name}</b>
            {s.seller?.nic_verified ? (
              <Icon name="verified" label={t.browse.card.verified} className="text-[15px] text-success" />
            ) : null}
          </span>
          <small className="block text-xs text-muted-foreground">
            {(s.seller?.total_bookings ?? 0) === 1
              ? fill(ts.statsOne, { year: memberSince })
              : fill(ts.statsMany, { count: s.seller?.total_bookings ?? 0, year: memberSince })}
          </small>
        </span>
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-surface-muted">
          <Icon name="chat" className="text-lg" />
        </span>
      </Link>

      {/* Packages and booking */}
      {packages.length > 0 ? (
        <PackagePicker serviceId={s.id} packages={packages} />
      ) : (
        <p className="mt-[22px] rounded-xl border border-border p-3.5 text-sm text-muted-foreground">
          {ts.noPackages}
        </p>
      )}

      {/* About */}
      <section className="mt-[22px]">
        <h2 className="mb-2 text-[23px]">{ts.about}</h2>
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{s.description}</p>
      </section>

      <section className="mt-3 rounded-xl border border-border bg-surface p-3.5">
        <h3 className="text-base">{ts.included}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {INCLUDED.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
              <Icon name="check_circle" className="mt-px text-base text-success" />
              {ts[item]}
            </li>
          ))}
        </ul>
      </section>

      {/* Reviews */}
      {reviews.length > 0 ? (
        <section className="mt-[22px]">
          <h2 className="mb-[11px] text-[23px]">
            {fill(ts.reviewsTitle, { count: s.seller?.total_reviews ?? reviews.length })}
          </h2>
          <div className="flex flex-col gap-2.5">
            {reviews.map((r) => (
              <article key={r.id} className="rounded-xl border border-border bg-surface p-3.5">
                <div className="flex items-center gap-2">
                  <Avatar name={r.reviewer?.full_name} size="sm" className="h-8 w-8 text-[11px]" />
                  <b className="flex-1 text-sm">{r.reviewer?.full_name}</b>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                    <Icon name="star" filled className="text-[13px]" />
                    {r.rating}
                  </span>
                </div>
                {r.comment ? (
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{r.comment}</p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
