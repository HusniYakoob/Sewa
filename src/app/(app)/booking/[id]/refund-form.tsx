"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState, useState } from "react";
import { requestRefund, type ActionState } from "./booking-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ErrorLine, Notice, fieldClass } from "./booking-ui";
import { useT } from "@/i18n/client";

const REASONS = ["quality", "incomplete", "no_show", "other"] as const;

/**
 * Report a problem with a finished job, or (fee) dispute the Customer Not
 * Available fee: then there is no reason to pick, only what happened.
 */
export function RefundForm({ bookingId, fee = false }: { bookingId: string; fee?: boolean }) {
  const t = useT();
  const w = t.booking.refund;
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    requestRefund,
    {},
  );

  if (state.ok) {
    return (
      <Notice tone="warning" icon="hourglass_top">
        {w.requested}
      </Notice>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" block onClick={() => setOpen(true)}>
        <Icon name="help" />
        {fee ? w.disputeFee : w.request}
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <div className="flex items-center gap-2.5">
        <StateArtwork name={"refund"} size={40} />
        <h3 className="text-[17px] tracking-tight">{fee ? w.disputeFee : w.request}</h3>
      </div>
      {fee ? (
        <input type="hidden" name="reason" value="other" />
      ) : (
        <Select name="reason" defaultValue="quality" aria-label={w.request}>
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {w.reasons[r]}
            </option>
          ))}
        </Select>
      )}
      <textarea
        name="explanation"
        rows={3}
        required={fee}
        placeholder={fee ? w.disputeFeePlaceholder : w.explainPlaceholder}
        aria-label={fee ? w.disputeFeePlaceholder : w.explainPlaceholder}
        className={cn(fieldClass, "min-h-[85px]")}
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="flex-1 rounded-xl"
          disabled={pending}
          confirm={{ title: t.ask.refund.title, body: t.ask.refund.body, confirmLabel: w.submit }}
        >
          {pending ? w.submitting : w.submit}
        </Button>
        <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setOpen(false)}>
          {w.cancel}
        </Button>
      </div>
    </form>
  );
}
