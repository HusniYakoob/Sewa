import Link from "next/link";
import { getCurrentProfile, getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/avatar";
import { sponsoredServiceIds } from "@/lib/server/sponsored";
import { formatLKR } from "@/lib/pricing";
import type { BookingStatus } from "@/lib/supabase/types";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";

const GRADIENTS = [
  ["#834DFB", "#6B2FE0"],
  ["#F0A868", "#E0453C"],
  ["#68C2F0", "#3467C9"],
  ["#7CD98B", "#12A150"],
  ["#F0C868", "#B8860B"],
];

const PROMOS = [
  { icon: "workspace_premium", g1: "#834DFB", g2: "#6B2FE0", title: "promoSellerTitle", subtitle: "promoSellerBody", href: "/become-seller" },
  { icon: "verified_user", g1: "#F0A868", g2: "#E0453C", title: "promoTrustTitle", subtitle: "promoTrustBody", href: "/categories" },
  { icon: "shield", g1: "#3467C9", g2: "#12A150", title: "promoPayTitle", subtitle: "promoPayBody", href: "/help" },
] as const;

function greetingFor(hour: number, t: Dictionary) {
  if (hour < 12) return t.browse.home.morning;
  if (hour < 17) return t.browse.home.afternoon;
  return t.browse.home.evening;
}

export default async function HomePage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const t = await getDictionary();
  const locale = await getLocale();
  const isSeller = profile?.active_context === "seller";
  const firstName = profile?.full_name?.split(" ")[0] || t.browse.home.noName;

  if (isSeller) {
    return (
      <SellerHome
        firstName={firstName}
        name={profile?.full_name ?? null}
        avatarUrl={profile?.avatar_url ?? null}
      />
    );
  }

  const { data: catData } = await supabase
    .from("categories")
    .select("id, name, slug, icon")
    .eq("is_active", true)
    .order("sort_order")
    .limit(8);
  const categories = (catData ?? []) as {
    id: string;
    name: string;
    slug: string;
    icon: string | null;
  }[];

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
    .select("id, scheduled_at, seller:seller_profiles(profile:profiles(full_name, avatar_url))")
    .eq("buyer_id", profile?.id ?? "")
    .eq("status", "accepted")
    .gte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const upcoming = upRow as unknown as {
    id: string;
    scheduled_at: string;
    seller: { profile: { full_name: string; avatar_url: string | null } | null } | null;
  } | null;

  const { data: gigData } = await supabase
    .from("services")
    .select(
      "id, title, price, rating, seller:seller_profiles(rating, nic_verified, plan:plans(key), profile:profiles(full_name))",
    )
    .eq("status", "active")
    .order("rank_score", { ascending: false })
    .order("rating", { ascending: false })
    .limit(4);
  const ranked = (gigData ?? []) as unknown as GigRow[];
  // One boosted ad leads the row, marked Sponsored (only while boosts are on).
  const boostedIds = await sponsoredServiceIds(1);
  let sponsoredId: string | null = null;
  let gigs = ranked;
  if (boostedIds.length) {
    const { data: boostedRow } = await supabase
      .from("services")
      .select(
        "id, title, price, rating, seller:seller_profiles(rating, nic_verified, plan:plans(key), profile:profiles(full_name))",
      )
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
  type GigRow = {
    id: string;
    title: string;
    price: number;
    rating: number;
    seller: {
      rating: number;
      nic_verified: boolean;
      plan: { key: string } | null;
      profile: { full_name: string } | null;
    } | null;
  };

  // "Top pros" ranks by the seller's own rating, not the gig's — dedupe by
  // seller so the same pro doesn't show twice from two of their gigs.
  const seenSellers = new Set<string>();
  const topPros = [...gigs]
    .sort((a, b) => (b.seller?.rating ?? 0) - (a.seller?.rating ?? 0))
    .filter((g) => {
      const name = g.seller?.profile?.full_name;
      if (!name || seenSellers.has(name)) return false;
      seenSellers.add(name);
      return true;
    })
    .slice(0, 2);

  const hour = new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Colombo" });

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-[22px] pt-3">
        <span className="flex items-center gap-1.5 rounded-full border border-border bg-surface py-1.5 pl-2.5 pr-3 text-[12.5px] font-bold">
          <Icon name="location_on" filled className="text-[15px] text-brand-text" /> Nugegoda
          <Icon name="expand_more" className="text-[15px] text-muted-foreground" />
        </span>
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface">
            <Icon name="notifications" className="text-[18px]" />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full border border-surface bg-danger" />
          </span>
          <Link href="/account">
            <Avatar
              avatarUrl={profile?.avatar_url}
              name={profile?.full_name}
              size="sm"
              className="h-9 w-9 text-[12.5px]"
            />
          </Link>
        </div>
      </div>

      <div className="px-[22px] pt-5">
        <p className="text-[13px] font-bold text-muted-foreground">
          {fill(t.browse.home.greetingName, { greeting: greetingFor(Number(hour), t), name: firstName })}
        </p>
        <h1 className="mt-1 text-[26px] font-extrabold leading-[1.15] tracking-tight">
          {t.browse.home.headline}
        </h1>
        <Link
          href="/categories"
          className="mt-4 flex items-center gap-2.5 rounded-2xl border-[1.5px] border-border bg-surface px-4 py-3.5"
        >
          <Icon name="search" className="text-brand-text" />
          <span className="flex-1 text-sm text-muted-foreground">{t.browse.home.search}</span>
          <Icon name="tune" className="text-lg text-muted-foreground/60" />
        </Link>
      </div>

      {/* Promo carousel */}
      <div className="mt-5 flex gap-3 overflow-x-auto px-[22px] pb-0.5">
        {PROMOS.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className="relative flex-none w-[280px] overflow-hidden rounded-[20px] p-4.5"
            style={{ background: `linear-gradient(135deg, ${p.g1}, ${p.g2})` }}
          >
            <div className="pointer-events-none absolute -bottom-6 -right-6 h-[100px] w-[100px] rounded-full bg-white/10" />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-[11px] bg-white/20">
              <Icon name={p.icon} className="text-lg text-white" />
            </span>
            <p className="relative mt-3 text-[15px] font-extrabold text-white">{t.browse.home[p.title]}</p>
            <p className="relative mt-0.5 text-xs text-white/85">{t.browse.home[p.subtitle]}</p>
          </Link>
        ))}
      </div>

      {/* Active job */}
      {active ? (
        <Link
          href={`/booking/${active.id}`}
          className="mx-[22px] mt-4.5 flex items-center gap-3 rounded-2xl bg-brand-tint p-3.5"
        >
          <span className="relative flex h-[34px] w-[34px] flex-none items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand/40" />
            <span className="relative flex h-[34px] w-[34px] items-center justify-center rounded-full bg-brand">
              <Icon name="cleaning_services" filled className="text-base text-white" />
            </span>
          </span>
          <div className="flex-1">
            <p className="text-[13px] font-extrabold">
              {fill(t.browse.home.activeJob, { title: active.service?.title ?? t.browse.common.job })}
            </p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">{t.browse.home.viewPins}</p>
          </div>
          <Icon name="chevron_right" className="text-brand-text" />
        </Link>
      ) : null}

      {/* Browse by category */}
      <div className="mt-5.5 px-[22px]">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[16px] font-extrabold">{t.browse.home.browseByCategory}</h2>
          <Link href="/categories" className="text-[12.5px] font-extrabold text-brand-text">
            {t.browse.home.seeAll}
          </Link>
        </div>
      </div>
      <div className="mt-3.5 flex gap-2.5 overflow-x-auto px-[22px] pb-0.5">
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/browse?category=${c.slug}`}
            className="flex flex-none items-center gap-2 rounded-full border border-border bg-surface py-2 pl-2 pr-4"
          >
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-brand-tint">
              <Icon name={c.icon ?? "category"} filled className="text-[18px] text-brand-text" />
            </span>
            <span className="whitespace-nowrap text-[12.5px] font-bold">{c.name}</span>
          </Link>
        ))}
      </div>

      {/* Featured service ads */}
      <div className="mt-5 px-[22px]">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[16px] font-extrabold">{t.browse.home.featured}</h2>
          <Link href="/browse" className="text-[12.5px] font-extrabold text-brand-text">
            {t.browse.home.seeAll}
          </Link>
        </div>
      </div>
      {gigs.length === 0 ? (
        <p className="mt-3 px-[22px] text-sm text-muted-foreground">
          {t.browse.home.noGigs}
        </p>
      ) : (
        <div className="mt-3.5 flex gap-3 overflow-x-auto px-[22px] pb-0.5">
          {gigs.map((g, i) => {
            const [g1, g2] = GRADIENTS[i % GRADIENTS.length];
            const isPro = g.seller?.plan?.key && g.seller.plan.key !== "starter";
            return (
              <Link
                key={g.id}
                href={`/service/${g.id}`}
                className="flex-none w-[200px] overflow-hidden rounded-[18px] border-[1.5px] border-border bg-surface"
              >
                <div
                  className="relative h-24"
                  style={{ background: `linear-gradient(135deg, ${g1}, ${g2})` }}
                >
                  {g.id === sponsoredId ? (
                    <span className="absolute bottom-2 left-2.5 rounded-md bg-black/45 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                      {t.browse.common.sponsored}
                    </span>
                  ) : null}
                  {isPro ? (
                    <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-accent px-2 py-1">
                      <Icon name="workspace_premium" className="text-[11px] text-[#5B4B00]" />
                      <span className="text-[9px] font-extrabold tracking-wide text-[#5B4B00]">PRO</span>
                    </span>
                  ) : null}
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 h-8 text-[12.5px] font-extrabold leading-tight">{g.title}</p>
                  <div className="mt-1.5 flex items-center gap-1">
                    <span className="truncate text-[11.5px] font-bold text-muted-foreground">
                      {g.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                    </span>
                    {g.seller?.nic_verified ? (
                      <Icon name="verified" filled className="flex-none text-xs text-brand-text" />
                    ) : null}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Icon name="star" filled className="text-[13px] text-[#EAB308]" />
                      <span className="text-[11.5px] font-extrabold">{(g.rating ?? 0).toFixed(1)}</span>
                    </span>
                    <span className="text-xs font-extrabold text-brand-text">{formatLKR(g.price)}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Upcoming */}
      {upcoming ? (
        <div className="mt-5.5 px-[22px]">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[16px] font-extrabold">{t.browse.home.upcoming}</h2>
            <Link href="/bookings" className="text-[12.5px] font-extrabold text-brand-text">
              {t.browse.home.seeAll}
            </Link>
          </div>
          <Link
            href={`/booking/${upcoming.id}`}
            className="mt-3 flex items-center gap-3 border-b border-border pb-4"
          >
            <Avatar
              avatarUrl={upcoming.seller?.profile?.avatar_url}
              name={upcoming.seller?.profile?.full_name}
              size="md"
              className="h-[46px] w-[46px] flex-none rounded-2xl"
            />
            <div className="flex-1">
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                {upcoming.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                <Icon name="verified" filled className="text-sm text-brand-text" />
              </p>
              <div className="mt-1 flex items-center gap-2.5 text-[11.5px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Icon name="calendar_month" className="text-sm" />
                  {new Date(upcoming.scheduled_at).toLocaleDateString(dateTag(locale), {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <span className="flex items-center gap-1">
                  <Icon name="schedule" className="text-sm" />
                  {new Date(upcoming.scheduled_at).toLocaleTimeString(dateTag(locale), {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
            <Icon name="chevron_right" className="text-muted-foreground/40" />
          </Link>
        </div>
      ) : null}

      {/* Top pros near you */}
      {topPros.length > 0 ? (
        <div className="mt-5 px-[22px]">
          <h2 className="text-[16px] font-extrabold">{t.browse.home.topPros}</h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {topPros.map((g, i) => {
              const [g1] = GRADIENTS[i % GRADIENTS.length];
              return (
                <Link
                  key={g.id}
                  href={`/service/${g.id}`}
                  className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-[0_4px_14px_-8px_rgba(131,77,251,.15)]"
                >
                  <span
                    className="h-12 w-12 flex-none rounded-2xl"
                    style={{ background: g1 }}
                  />
                  <div className="flex-1">
                    <p className="flex items-center gap-1 text-sm font-extrabold">
                      {g.seller?.profile?.full_name ?? t.browse.common.sewaPro}
                      <Icon name="verified" filled className="text-sm text-brand-text" />
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{g.title}</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-background px-2.5 py-1.5">
                    <Icon name="star" filled className="text-sm text-[#EAB308]" />
                    <span className="text-xs font-extrabold">{(g.seller?.rating ?? 0).toFixed(1)}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

async function SellerHome({
  firstName,
  name,
  avatarUrl,
}: {
  firstName: string;
  name: string | null;
  avatarUrl: string | null;
}) {
  const supabase = await createClient();
  const seller = await getCurrentSellerProfile();
  const t = await getDictionary();
  const locale = await getLocale();
  const tt = t.browse.sellerHome;
  const profileIncomplete =
    !seller?.description?.trim() || (seller?.service_areas?.length ?? 0) === 0;

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const lastMonthStart = new Date(monthStart);
  lastMonthStart.setMonth(lastMonthStart.getMonth() - 1);

  const [
    { data: earningsRows },
    { data: lastMonthRows },
    { data: weekRows },
    { count: adCount },
    { data: currentPlan },
    { data: recentJobs },
  ] = await Promise.all([
    supabase
      .from("wallet_entries")
      .select("amount")
      .eq("seller_id", seller?.id ?? "")
      .eq("type", "earning")
      .gte("created_at", monthStart.toISOString()),
    supabase
      .from("wallet_entries")
      .select("amount")
      .eq("seller_id", seller?.id ?? "")
      .eq("type", "earning")
      .gte("created_at", lastMonthStart.toISOString())
      .lt("created_at", monthStart.toISOString()),
    supabase
      .from("wallet_entries")
      .select("amount, created_at")
      .eq("seller_id", seller?.id ?? "")
      .eq("type", "earning")
      .gte("created_at", weekStart.toISOString()),
    supabase
      .from("services")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", seller?.id ?? ""),
    seller?.plan_id
      ? supabase.from("plans").select("key").eq("id", seller.plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("bookings")
      .select("id, total_charged, seller_net, completed_at, service:services(title)")
      .eq("seller_id", seller?.id ?? "")
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(3),
  ]);

  const monthEarnings = (earningsRows ?? []).reduce((sum, r) => sum + Number(r.amount), 0);
  const lastMonthEarnings = (lastMonthRows ?? []).reduce((sum, r) => sum + Number(r.amount), 0);
  const trendPct =
    lastMonthEarnings > 0 ? Math.round(((monthEarnings - lastMonthEarnings) / lastMonthEarnings) * 100) : null;
  const adsCount = adCount ?? 0;
  const upgrade = currentPlan?.key !== "business";
  const recent = (recentJobs ?? []) as unknown as {
    id: string;
    total_charged: number;
    seller_net: number;
    completed_at: string | null;
    service: { title: string } | null;
  }[];

  const dayBuckets = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return { date: d, total: 0 };
  });
  for (const row of weekRows ?? []) {
    const d = new Date(row.created_at);
    const idx = dayBuckets.findIndex((b) => b.date.toDateString() === d.toDateString());
    if (idx >= 0) dayBuckets[idx].total += Number(row.amount);
  }
  const maxDay = Math.max(1, ...dayBuckets.map((b) => b.total));
  const weekTotal = dayBuckets.reduce((s, b) => s + b.total, 0);
  const hour = new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Colombo" });

  const stats = [
    { icon: "task_alt", label: tt.jobsCompleted, value: String(seller?.total_bookings ?? 0) },
    { icon: "star", label: tt.rating, value: (seller?.rating ?? 0).toFixed(1) },
    { icon: "campaign", label: tt.activeAds, value: String(adsCount) },
    {
      icon: "verified_user",
      label: tt.nicStatus,
      value: seller?.nic_verified ? tt.verified : tt.pending,
    },
  ];

  return (
    <div>
      <div className="flex items-center gap-2.5 px-[22px] pt-3.5">
        <div className="flex-1">
          <p className="text-xs font-bold text-muted-foreground">{greetingFor(Number(hour), t)}</p>
          <p className="mt-0.5 text-[19px] font-extrabold">{firstName}</p>
        </div>
        <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface">
          <Icon name="notifications" className="text-[19px]" />
          <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full border border-surface bg-danger" />
        </span>
        <Link href="/account">
          <Avatar avatarUrl={avatarUrl} name={name} size="sm" className="h-10 w-10" />
        </Link>
      </div>

      <div className="relative mx-[22px] mt-3.5 overflow-hidden rounded-[24px] shadow-[0_10px_28px_rgba(131,77,251,.14)]">
        <div className="relative overflow-hidden bg-[linear-gradient(135deg,#834dfb,#6b2fe0)] p-5">
          <div className="pointer-events-none absolute -right-8 -top-8 h-[130px] w-[130px] rounded-full bg-white/10" />
          <div className="relative">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#D9C9FF]">
              {tt.earningsMonth}
            </p>
            <p className="mt-1 text-[34px] font-extrabold leading-none tracking-tight text-white">
              {formatLKR(monthEarnings)}
            </p>
            {trendPct !== null ? (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/[.16] px-2.5 py-1">
                <Icon
                  name={trendPct >= 0 ? "trending_up" : "trending_down"}
                  filled
                  className="text-sm text-[#3DDC84]"
                />
                <span className="text-[11.5px] font-bold text-white">
                  {fill(tt.trend, { change: `${trendPct >= 0 ? "+" : ""}${trendPct}%` })}
                </span>
              </span>
            ) : null}
            {upgrade ? (
              <>
                <div className="my-4 h-px bg-white/20" />
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-[#E4D9FB]">
                    {tt.upgrade}
                  </span>
                  <Link href="/plans" className="text-xs font-extrabold text-accent">
                    {tt.viewPlans} →
                  </Link>
                </div>
              </>
            ) : null}
          </div>
        </div>
        <div className="bg-surface p-4.5">
          <p className="text-xs font-bold text-muted-foreground">{tt.myIncome}</p>
          <p className="mt-0.5 text-2xl font-extrabold">{formatLKR(weekTotal)}</p>
          <p className="text-[11px] text-muted-foreground/70">{tt.last7}</p>
          <div className="mt-4 flex h-[70px] items-end gap-2">
            {dayBuckets.map((b, i) => (
              <div key={i} className="flex-1">
                <div
                  className="mx-auto max-w-[20px] rounded-md bg-brand"
                  style={{ height: `${Math.max(6, (b.total / maxDay) * 70)}px` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-2">
            {dayBuckets.map((b, i) => (
              <span
                key={i}
                className="flex-1 text-center text-[10px] font-bold text-muted-foreground/60"
              >
                {b.date.toLocaleDateString(dateTag(locale), { weekday: "narrow" })}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-[22px] mt-3.5 grid grid-cols-2 gap-2.5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-[18px] border-[1.5px] border-border bg-surface p-3.5"
          >
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-brand-tint">
              <Icon name={s.icon} filled className="text-[19px] text-brand-text" />
            </span>
            <p className="mt-2 text-[11.5px] font-bold text-muted-foreground">{s.label}</p>
            <p className="mt-0.5 text-[19px] font-extrabold">{s.value}</p>
          </div>
        ))}
      </div>

      {profileIncomplete ? (
        <div className="px-[22px] pt-3.5">
          <Link
            href="/seller-profile"
            className="flex items-center gap-3 rounded-2xl bg-brand-tint p-3.5"
          >
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface">
              <Icon name="edit_note" className="text-brand-text" />
            </span>
            <div className="flex-1">
              <p className="text-[13.5px] font-extrabold">{tt.profileTitle}</p>
              <p className="text-xs text-muted-foreground">{tt.profileBody}</p>
            </div>
            <Icon name="chevron_right" className="text-brand-text" />
          </Link>
        </div>
      ) : null}

      {recent.length > 0 ? (
        <div className="mx-[22px] mt-3.5 rounded-[20px] border-[1.5px] border-border bg-surface p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-sm font-extrabold">{tt.recentPayouts}</span>
            <Link href="/earnings" className="text-xs font-extrabold text-brand-text">
              {t.browse.home.seeAll}
            </Link>
          </div>
          <div className="flex flex-col gap-2.5">
            {recent.map((r) => (
              <div key={r.id} className="flex items-center gap-2.5">
                <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[10px] bg-brand-tint">
                  <Icon name="cleaning_services" className="text-[17px] text-brand-text" />
                </span>
                <div className="flex-1">
                  <p className="text-[13px] font-bold">{r.service?.title ?? t.browse.common.job}</p>
                  <p className="text-[11px] text-muted-foreground/70">
                    {r.completed_at
                      ? new Date(r.completed_at).toLocaleDateString(dateTag(locale), {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })
                      : ""}
                  </p>
                </div>
                <span className="text-[13.5px] font-extrabold">{formatLKR(r.seller_net)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 px-[22px] pb-24 pt-5">
        {[
          { href: "/services", icon: "campaign", label: tt.myServiceAds },
          { href: "/bookings", icon: "event", label: t.nav.jobs },
          { href: "/earnings", icon: "account_balance_wallet", label: t.nav.wallet },
          { href: "/verify-nic", icon: "verified_user", label: tt.verification },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex flex-col justify-between gap-6 rounded-2xl bg-surface p-4 shadow-[0_6px_20px_-12px_rgba(131,77,251,.3)]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand-tint">
              <Icon name={l.icon} filled className="text-2xl text-brand-text" />
            </span>
            <span className="text-sm font-extrabold">{l.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
