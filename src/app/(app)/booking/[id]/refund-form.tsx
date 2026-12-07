"use client";

import { useActionState, useState } from "react";
import { requestRefund, type ActionState } from "./booking-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { ErrorLine, Notice, fieldClass } from "./booking-ui";
import { useT } from "@/i18n/client";

const REASONS = ["quality", "incomplete", "no_show", "other"] as const;

export function RefundForm({ bookingId }: { bookingId: string }) {
  const w = useT().booking.refund;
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
        {w.request}
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <h3 className="text-[17px] tracking-tight">{w.request}</h3>
      <select
        name="reason"
        defaultValue="quality"
        aria-label={w.request}
        className={cn(fieldClass, "min-h-[46px]")}
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>
            {w.reasons[r]}
          </option>
        ))}
      </select>
      <textarea
        name="explanation"
        rows={3}
        placeholder={w.explainPlaceholder}
        aria-label={w.explainPlaceholder}
        className={cn(fieldClass, "min-h-[85px]")}
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="flex-1 rounded-xl" disabled={pending}>
          {pending ? w.submitting : w.submit}
        </Button>
        <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setOpen(false)}>
          {w.cancel}
        </Button>
      </div>
    </form>
  );
}
