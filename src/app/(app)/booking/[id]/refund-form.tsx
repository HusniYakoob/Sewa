"use client";

import { useActionState, useState } from "react";
import { requestRefund, type ActionState } from "./booking-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Card } from "@/components/ui/card";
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
      <Card className="flex items-center gap-2 border-warning/40">
        <Icon name="hourglass_top" className="text-warning" />
        <p className="text-sm font-medium">{w.requested}</p>
      </Card>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="ghost" block onClick={() => setOpen(true)}>
        {w.request}
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="booking_id" value={bookingId} />
      <select
        name="reason"
        defaultValue="quality"
        className="h-12 w-full rounded-lg border border-border bg-surface px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
        className="w-full rounded-lg border border-border bg-surface p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      />
      {state.error ? (
        <p className="flex items-center gap-1.5 text-sm text-danger">
          <Icon name="error" className="text-base" />
          {state.error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" block onClick={() => setOpen(false)}>
          {w.cancel}
        </Button>
        <Button type="submit" block disabled={pending}>
          {pending ? w.submitting : w.submit}
        </Button>
      </div>
    </form>
  );
}
