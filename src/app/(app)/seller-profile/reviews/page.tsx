import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { MarqueeText } from "@/components/ui/marquee-text";
import { StateNote } from "@/components/ui/state-artwork";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { nowMs } from "@/lib/clock";
import { REVIEW_TAGS } from "@/lib/ratings";
import { RatingSummary, Stars, summarise } from "../../../(open)/service/[id]/reviews-section";
import { ReplyForm } from "./reply-form";

type Row = {
  id: string;
  rating: number;
  comment: string | null;
  tags: string[] | null;
  created_at: string;
  reply: string | null;
  replied_at: string | null;
  reviewer: { full_name: string } | null;
  service: { title: string } | null;
};

/** A provider's own reviews, newest first, each with one public reply. */
export default async function SellerReviewsPage() {
  const [seller, t, locale] = await Promise.all([getCurrentSellerProfile(), getDictionary(), getLocale()]);
  if (!seller) redirect("/account");
  const rt = t.ratings;
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select("id, rating, comment, tags, created_at, reply, replied_at, reviewer:profiles(full_name), service:services(title)")
    .eq("seller_id", seller.id)
    .is("hidden_at", null)
    .lte("visible_at", new Date(nowMs()).toISOString())
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as unknown as Row[];
  const summary = summarise(rows.map((r) => Number(r.rating)));
  const waiting = rows.filter((r) => !r.reply).length;

  return (
    <div className="pb-24">
      <AppHeader title={rt.reviewsTitle} subtitle={rt.reviewsSub} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <div className="mx-auto flex flex-col gap-2.5 px-5 pt-4 lg:max-w-[720px]">
        {rows.length === 0 ? (
          <StateNote artwork="reviews" className="rounded-xl border border-border">
            <p className="font-extrabold text-foreground">{rt.noReviews}</p>
            <p>{rt.noReviewsBody}</p>
          </StateNote>
        ) : (
          <>
            <RatingSummary summary={summary} t={t} />
            <p className="mt-1 text-xs font-bold text-muted-foreground">
              {waiting === 0 ? rt.allAnswered : waiting === 1 ? rt.unansweredOne : fill(rt.unanswered, { count: waiting })}
            </p>
            {rows.map((r) => {
              const tags = REVIEW_TAGS.filter((tag) => r.tags?.includes(tag));
              const who = r.reviewer?.full_name ?? t.booking.detail.customer;
              return (
                <article key={r.id} className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={who} size="sm" className="h-9 w-9 text-[12px]" />
                    <span className="min-w-0 flex-1">
                      <MarqueeText className="text-sm font-bold">{who}</MarqueeText>
                      <span className="block text-[11px] text-muted-foreground">
                        {formatDate(r.created_at, locale)}
                        {r.service?.title ? ` · ${r.service.title}` : ""}
                      </span>
                    </span>
                    <span className="flex-none pt-0.5">
                      <span className="sr-only">{r.rating} / 5</span>
                      <Stars value={r.rating} className="text-[13px]" />
                    </span>
                  </div>
                  {tags.length ? (
                    <ul className="mt-2.5 flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <li key={tag} className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-extrabold">
                          {rt.reviewTags[tag]}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {r.comment ? <p className="mt-2.5 text-[13px] leading-relaxed [overflow-wrap:anywhere]">{r.comment}</p> : null}
                  {r.reply ? (
                    <div className="mt-3 rounded-lg bg-surface-muted px-3 py-2.5">
                      <p className="text-[11px] font-extrabold">
                        {rt.yourReply}
                        {r.replied_at ? (
                          <span className="font-semibold text-muted-foreground"> · {formatDate(r.replied_at, locale)}</span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                        {r.reply}
                      </p>
                    </div>
                  ) : (
                    <ReplyForm reviewId={r.id} reviewerName={who.split(" ")[0]} />
                  )}
                </article>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
