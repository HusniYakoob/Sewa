"use client";

import { useActionState, useState } from "react";
import { createReview, type ReviewState } from "./review-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ErrorLine, Notice, fieldClass } from "./booking-ui";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";

export function ReviewForm({
  bookingId,
  sellerId,
  serviceId,
}: {
  bookingId: string;
  sellerId: string;
  serviceId: string;
}) {
  const t = useT();
  const w = t.booking.review;
  const TAGS = [w.tagOnTime, w.tagGreatWork, w.tagFriendly, w.tagRebook];
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [state, action, pending] = useActionState<ReviewState, FormData>(
    createReview,
    {},
  );

  if (state.ok) {
    return (
      <Notice tone="success" icon="check_circle">
        {w.thanks}
      </Notice>
    );
  }

  function toggleTag(tag: string) {
    setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]));
  }

  const combinedComment = [comment.trim(), tags.length ? tags.join(", ") : ""]
    .filter(Boolean)
    .join(" — ");

  return (
    <form action={action} className="flex flex-col gap-3.5 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="seller_id" value={sellerId} />
      <input type="hidden" name="service_id" value={serviceId} />
      <input type="hidden" name="rating" value={rating} />
      <input type="hidden" name="comment" value={combinedComment} />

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
                n <= rating ? "text-foreground" : "text-border-strong",
              )}
            />
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-[7px]">
        {TAGS.map((tag) => {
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
              {tag}
            </button>
          );
        })}
      </div>

      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder={w.notePlaceholder}
        aria-label={w.notePlaceholder}
        className={cn(fieldClass, "min-h-[85px]")}
      />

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
