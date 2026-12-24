import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/dictionaries";
import { fill, formatDate } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { MarqueeText } from "@/components/ui/marquee-text";

export type ReviewItem = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reply?: string | null;
  reviewer: { full_name: string } | null;
};

/** The columns a public review list reads. */
export const REVIEW_COLUMNS = "id, rating, comment, created_at, reply, reviewer:profiles(full_name)";

/** Average, count and how many reviews gave each number of stars. */
export function summarise(ratings: number[]) {
  const count = ratings.length;
  const average = count ? ratings.reduce((s, r) => s + r, 0) / count : 0;
  const bars = [5, 4, 3, 2, 1].map((stars) => ({ stars, n: ratings.filter((r) => r === stars).length }));
  return { count, average, bars };
}

/** Five stars, filled to the rating (rounded to the nearest half is not needed: whole stars read cleaner). */
export function Stars({ value, className }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className={cn("inline-flex items-center gap-px", className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" filled={i <= full} className={i <= full ? "star-on" : "text-border-strong"} />
      ))}
    </span>
  );
}

/** The rating summary: the average large, its stars and count, and a bar per star level. */
export function RatingSummary({ summary, t }: { summary: ReturnType<typeof summarise>; t: Dictionary }) {
  const w = t.browse.reviews;
  const max = Math.max(1, ...summary.bars.map((b) => b.n));
  return (
    <div className="flex items-center gap-5 rounded-xl border border-border bg-surface px-4 py-4 lg:gap-8 lg:p-5">
      <div className="flex-none text-center">
        <p className="rating-num font-display text-[44px] leading-none tabular-nums">{summary.average.toFixed(1)}</p>
        <Stars value={summary.average} className="mt-1.5 text-[14px]" />
        <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
          {summary.count === 1 ? w.basedOne : fill(w.basedMany, { count: summary.count })}
        </p>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-1" aria-label={w.breakdown}>
        {summary.bars.map((b) => (
          <li key={b.stars} className="flex items-center gap-2 text-[12px]">
            <span className="w-3 flex-none text-right font-extrabold tabular-nums">{b.stars}</span>
            <Icon name="star" filled className="star-on flex-none text-[11px]" />
            <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-muted">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${(b.n / max) * 100}%` }} />
            </span>
            <span className="w-5 flex-none text-right tabular-nums text-muted-foreground">
              <span className="sr-only">{fill(w.starsN, { stars: b.stars })}: </span>
              {b.n}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReviewCard({
  r,
  locale,
  replyLabel,
}: {
  r: ReviewItem;
  locale: Locale;
  /** "Reply from Kamal", shown above the provider's reply. */
  replyLabel?: string;
}) {
  return (
    <article className="rounded-xl border border-border bg-surface p-4 lg:p-5">
      <div className="flex items-start gap-3">
        <Avatar name={r.reviewer?.full_name} size="sm" className="h-9 w-9 text-[12px]" />
        <span className="min-w-0 flex-1">
          <MarqueeText className="text-sm font-bold">{r.reviewer?.full_name}</MarqueeText>
          <time dateTime={r.created_at} className="block text-[11px] text-muted-foreground">
            {formatDate(r.created_at, locale)}
          </time>
        </span>
        <span className="flex-none pt-0.5">
          <span className="sr-only">{r.rating} / 5</span>
          <Stars value={r.rating} className="text-[13px]" />
        </span>
      </div>
      {r.comment ? <p className="mt-3 text-[13px] leading-relaxed [overflow-wrap:anywhere]">{r.comment}</p> : null}
      {r.reply ? (
        <div className="mt-3 rounded-lg bg-surface-muted px-3 py-2.5">
          {replyLabel ? <p className="text-[11px] font-extrabold">{replyLabel}</p> : null}
          <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{r.reply}</p>
        </div>
      ) : null}
    </article>
  );
}

/**
 * Reviews of this service on its page: the summary, the latest few and a link
 * to all of them. Only reviews of this service count here, not the seller's
 * other services.
 */
export function ReviewsSection({
  serviceId,
  ratings,
  latest,
  t,
  locale,
  replyLabel,
}: {
  serviceId: string;
  ratings: number[];
  latest: ReviewItem[];
  t: Dictionary;
  locale: Locale;
  replyLabel?: string;
}) {
  const w = t.browse.reviews;
  const summary = summarise(ratings);
  return (
    <section id="reviews" className="mt-6 scroll-mt-24 lg:mt-10" aria-labelledby="reviews-title">
      <div className="mb-2.5 flex items-end justify-between gap-3 lg:mb-4">
        <h2 id="reviews-title" className="text-[20px] lg:text-[24px]">
          {w.title}
        </h2>
        {summary.count > latest.length ? (
          <Link
            href={`/service/${serviceId}/reviews`}
            className="inline-flex min-h-10 items-center gap-0.5 text-[13px] font-extrabold hover:underline"
          >
            {fill(w.seeAll, { count: summary.count })}
            <Icon name="chevron_right" className="text-[16px]" />
          </Link>
        ) : null}
      </div>
      {summary.count === 0 ? (
        <StateNote artwork="reviews" className="rounded-xl border border-border">
          <p className="font-extrabold text-foreground">{w.noneTitle}</p>
          <p>{w.noneBody}</p>
        </StateNote>
      ) : (
        <>
          <RatingSummary summary={summary} t={t} />
          <div className="mt-2.5 flex flex-col gap-2.5 lg:grid lg:grid-cols-2 lg:gap-3">
            {latest.map((r) => (
              <ReviewCard key={r.id} r={r} locale={locale} replyLabel={replyLabel} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
