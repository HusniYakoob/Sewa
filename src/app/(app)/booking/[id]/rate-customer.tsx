"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/client";
import { fill } from "@/i18n/format";
import { BUYER_TAGS, type BuyerTag } from "@/lib/ratings";
import { ErrorLine, Notice, fieldClass } from "./booking-ui";
import { rateCustomer, type ReviewState } from "./review-actions";

/** The provider's private rating of the customer, after the job. */
export function RateCustomer({
  bookingId,
  buyerName,
  rated,
}: {
  bookingId: string;
  buyerName: string;
  rated: number | null;
}) {
  const t = useT();
  const rt = t.ratings;
  const w = t.booking.review;
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<BuyerTag[]>([]);
  const [state, action, pending] = useActionState<ReviewState, FormData>(rateCustomer, {});
  const first = buyerName.split(" ")[0];

  if (rated || state.ok) {
    return (
      <Notice tone="success" icon="lock">
        {fill(rt.ratedCustomer, { name: first, n: rated ?? rating })}
      </Notice>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3.5 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="rating" value={rating} />
      {tags.map((tag) => (
        <input key={tag} type="hidden" name="tags" value={tag} />
      ))}
      <div>
        <h3 className="text-[17px] tracking-tight">{rt.rateCustomer}</h3>
        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
          <Icon name="lock" className="mt-px flex-none text-sm" />
          {fill(rt.rateCustomerBody, { name: first })}
        </p>
      </div>
      <fieldset>
        <legend className="mb-1 text-[13px] font-extrabold">{fill(rt.howWasCustomer, { name: first })}</legend>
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
              <Icon name="star" filled={n <= rating} className={cn("text-[28px]", n <= rating ? "star-on" : "text-border-strong")} />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-[7px]">
        {BUYER_TAGS.map((tag) => {
          const active = tags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={active}
              onClick={() => setTags((x) => (x.includes(tag) ? x.filter((y) => y !== tag) : [...x, tag]))}
              className={cn(
                "inline-flex min-h-[41px] items-center rounded-full px-[13px] py-[7px] text-xs font-extrabold transition-colors",
                active ? "bg-control text-control-foreground" : "bg-surface-muted text-foreground hover:bg-hover",
              )}
            >
              {rt.buyerTags[tag]}
            </button>
          );
        })}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-extrabold">{rt.noteLabel}</span>
        <textarea name="note" rows={2} maxLength={500} placeholder={rt.notePlaceholder} className={cn(fieldClass, "min-h-[64px]")} />
      </label>
      {state.error ? <ErrorLine text={state.error} /> : null}
      <Button
        type="submit"
        block
        loading={pending}
        disabled={pending || rating === 0}
        confirm={{ title: rt.askRate.title, body: rt.askRate.body, confirmLabel: rt.sendRating }}
      >
        {pending ? rt.sendingRating : rt.sendRating}
      </Button>
    </form>
  );
}
