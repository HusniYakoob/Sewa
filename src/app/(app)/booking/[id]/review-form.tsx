"use client";

import { useActionState, useState } from "react";
import { createReview, type ReviewState } from "./review-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ErrorLine, Notice, fieldClass } from "./booking-ui";
import { cn } from "@/lib/utils";
import { useLocale, useT } from "@/i18n/client";
import { fill, formatDate } from "@/i18n/format";
import { REVIEW_TAGS, type ReviewTag } from "@/lib/ratings";

export function ReviewForm({
  bookingId,
  sellerName,
  showsBy,
}: {
  bookingId: string;
  sellerName: string;
  /** When the review shows at the latest: 14 days after the job. */
  showsBy: string;
}) {
  const t = useT();
  const locale = useLocale();
  const w = t.booking.review;
  const rt = t.ratings;
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<ReviewTag[]>([]);
  const [comment, setComment] = useState("");
  const [state, action, pending] = useActionState<ReviewState, FormData>(
    createReview,
    {},
  );

  const shows = fill(rt.shownWhen, {
    name: sellerName,
    date: formatDate(showsBy, locale, { day: "numeric", month: "short" }),
  });

  if (state.ok) {
    return (
      <Notice tone="success" icon="check_circle">
        {w.thanks} {shows}
      </Notice>
    );
  }

  function toggleTag(tag: ReviewTag) {
    setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));
  }

  return (
    <form action={action} className="flex flex-col gap-3.5 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="rating" value={rating} />
      {tags.map((tag) => (
        <input key={tag} type="hidden" name="tags" value={tag} />
      ))}

      <h3 className="text-[17px] tracking-tight">{w.howWas}</h3>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            aria-label={n === 1 ? w.starOne : fill(w.starMany, { count: n })}
            aria-pressed={n === rating}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-muted"
          >
            <Icon
              name="star"
              filled={n <= rating}
              className={cn(
                "text-[28px]",
                n <= rating ? "star-on" : "text-border-strong",
              )}
            />
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-[7px]">
        {REVIEW_TAGS.map((tag) => {
          const active = tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={active}
              onClick={() => toggleTag(tag)}
              className={cn(
                "inline-flex min-h-[41px] items-center rounded-full px-[13px] py-[7px] text-xs font-extrabold transition-colors",
                active
                  ? "bg-control text-control-foreground"
                  : "bg-surface-muted text-foreground hover:bg-hover",
              )}
            >
              {rt.reviewTags[tag]}
            </button>
          );
        })}
      </div>

      <textarea
        name="comment"
        maxLength={2000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder={w.notePlaceholder}
        aria-label={w.notePlaceholder}
        className={cn(fieldClass, "min-h-[85px]")}
      />

      <p className="text-xs text-muted-foreground">{shows}</p>

      <Notice icon="schedule">
        {w.releaseNote.split("{window}")[0]}
        <b className="text-foreground">{w.disputeWindow}</b>
        {w.releaseNote.split("{window}")[1]}
      </Notice>

      {state.error ? <ErrorLine text={state.error} /> : null}

      <Button
        type="submit"
        block
        disabled={pending || rating === 0}
        confirm={{ title: t.ask.review.title, body: t.ask.review.body, confirmLabel: w.submit }}
      >
        {pending ? w.submitting : w.submit}
      </Button>
    </form>
  );
}
