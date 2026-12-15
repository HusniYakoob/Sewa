"use client";

import { StateArtwork } from "@/components/ui/state-artwork";
import { useActionState, useState } from "react";
import { cancelBooking, type ActionState } from "./booking-actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ErrorLine, Notice, fieldClass } from "./booking-ui";
import { useT } from "@/i18n/client";

export function CancelForm({
  bookingId,
  note,
}: {
  bookingId: string;
  note: string;
}) {
  const t = useT();
  const w = t.booking.cancel;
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
        variant="outline"
        block
        className="text-danger"
        onClick={() => setOpen(true)}
      >
        <Icon name="flag" />
        {w.cancelBooking}
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <div className="flex items-center gap-2.5">
        <StateArtwork name={"cancel"} size={40} />
        <h3 className="text-[17px] tracking-tight">{w.cancelBooking}</h3>
      </div>
      <Notice icon="info">{note}</Notice>
      <textarea
        name="reason"
        rows={2}
        placeholder={w.reasonPlaceholder}
        aria-label={w.reasonPlaceholder}
        className={fieldClass}
      />
      {state.error ? <ErrorLine text={state.error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          variant="destructive"
          className="flex-1 rounded-xl"
          disabled={pending}
          confirm={{ tone: "danger", title: t.ask.cancel.title, body: t.ask.cancel.body, confirmLabel: w.confirm, labels: { cancel: w.keep } }}
        >
          {pending ? w.cancelling : w.confirm}
        </Button>
        <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setOpen(false)}>
          {w.keep}
        </Button>
      </div>
    </form>
  );
}
