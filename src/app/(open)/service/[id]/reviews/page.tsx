import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sellingModeBlock } from "@/components/buying-only";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { REVIEW_COLUMNS, RatingSummary, ReviewCard, summarise, type ReviewItem } from "../reviews-section";
import { nowMs } from "@/lib/clock";

const STEP = 20;

/** Every review of one service: the summary, a filter by stars and the list, newest first. */
export default async function ServiceReviewsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ stars?: string; n?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const w = t.browse.reviews;

  const { data: service } = await supabase
    .from("services")
    .select("id, title, seller_id, seller:seller_profiles(profile:profiles(full_name))")
    .eq("id", id)
    .maybeSingle();
  if (!service) notFound();
  const blocked = await sellingModeBlock({ ownSellerId: (service as { seller_id: string }).seller_id });
  if (blocked) return blocked;

  const stars = [1, 2, 3, 4, 5].includes(Number(sp.stars)) ? Number(sp.stars) : null;
  const shown = Math.min(500, Math.max(STEP, Number(sp.n) || STEP));

  const shownBefore = new Date(nowMs()).toISOString();
  const sellerFirst =
    (service as unknown as { seller: { profile: { full_name: string } | null } | null }).seller?.profile?.full_name?.split(" ")[0] ??
    t.browse.common.sewaPro;
  let query = supabase
    .from("reviews")
    .select(REVIEW_COLUMNS)
    .eq("service_id", id)
    .is("hidden_at", null)
    .lte("visible_at", shownBefore)
    .order("created_at", { ascending: false })
    .limit(shown + 1);
  if (stars) query = query.eq("rating", stars);
  const [{ data: ratingData }, { data: reviewData }] = await Promise.all([
    supabase
      .from("reviews")
      .select("rating")
      .eq("service_id", id)
      .is("hidden_at", null)
      .lte("visible_at", shownBefore)
      .limit(5000),
    query,
  ]);
  const summary = summarise(((ratingData ?? []) as { rating: number }[]).map((r) => Number(r.rating)));
  const rows = (reviewData ?? []) as unknown as ReviewItem[];
  const more = rows.length > shown;
  const list = rows.slice(0, shown);
  const href = (next: { stars?: number | null; n?: number }) => {
    const q = new URLSearchParams();
    const s = next.stars === undefined ? stars : next.stars;
    if (s) q.set("stars", String(s));
    if (next.n) q.set("n", String(next.n));
    const qs = q.toString();
    return `/service/${id}/reviews${qs ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) =>
    cn(
      "inline-flex min-h-10 flex-none items-center gap-1 rounded-full border px-3.5 text-[13px] font-extrabold transition-colors",
      on ? "border-foreground bg-control text-control-foreground" : "border-border bg-surface hover:bg-hover",
    );

  return (
    <div className="pb-24">
      <AppHeader title={w.allTitle} subtitle={(service as { title: string }).title} backHref={`/service/${id}`} backLabel={t.common.back} />
      <div className="px-5 pt-4 lg:max-w-[760px]">
        {summary.count === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{w.noneBody}</p>
        ) : (
          <>
            <RatingSummary summary={summary} t={t} />
            <nav aria-label={w.breakdown} className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
              <Link href={href({ stars: null })} replace className={chip(!stars)} aria-current={!stars ? "true" : undefined}>
                {fill(w.allN, { count: summary.count })}
              </Link>
              {summary.bars.map((b) => (
                <Link
                  key={b.stars}
                  href={href({ stars: b.stars })}
                  replace
                  className={chip(stars === b.stars)}
                  aria-current={stars === b.stars ? "true" : undefined}
                >
                  {b.stars} <Icon name="star" filled className="star-on text-[12px]" />
                  <span className="font-semibold opacity-70">{b.n}</span>
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2.5">
              {list.map((r) => (
                <ReviewCard key={r.id} r={r} locale={locale} replyLabel={fill(t.ratings.replyFrom, { name: sellerFirst })} />
              ))}
              {list.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">{w.noneTitle}</p> : null}
            </div>
            {more ? (
              <Link href={href({ n: shown + STEP })} replace scroll={false} className={buttonVariants({ variant: "outline", block: true, className: "mt-4" })}>
                {w.more}
              </Link>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
