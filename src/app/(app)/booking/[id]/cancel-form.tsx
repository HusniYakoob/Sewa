"use client";

import { useActionState, useState } from "react";
import { cancelBooking, type ActionState } from "./booking-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/i18n/client";

export function CancelForm({
  bookingId,
  note,
}: {
  bookingId: string;
  note: string;
}) {
  const w = useT().booking.cancel;
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    cancelBooking,
    {},
  );

  if (state.ok) return null;

  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        block
        className="text-danger"
        onClick={() => setOpen(true)}
      >
        {w.cancelBooking}
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="booking_id" value={bookingId} />
      <p className="text-sm text-muted-foreground">{note}</p>
      <textarea
        name="reason"
        rows={2}
        placeholder={w.reasonPlaceholder}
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
          {w.keep}
        </Button>
        <Button type="submit" variant="destructive" block disabled={pending}>
          {pending ? w.cancelling : w.confirm}
        </Button>
      </div>
    </form>
  );
}
