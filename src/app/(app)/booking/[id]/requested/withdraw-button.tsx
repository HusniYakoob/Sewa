"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { cancelBooking, type ActionState } from "../booking-actions";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Withdraw a paid request. `compact` draws the small in-row button of the bookings list. */
export function WithdrawButton({ bookingId, compact = false }: { bookingId: string; compact?: boolean }) {
  const w = useT().booking.requested;
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(
    cancelBooking,
    {},
  );

  useEffect(() => {
    if (state.ok) router.replace("/bookings");
  }, [state.ok, router]);

  return (
    <form
      action={action}
      className={compact ? "flex flex-1 flex-col" : undefined}
      onSubmit={(e) => {
        if (!confirm(w.withdrawConfirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="booking_id" value={bookingId} />
      <Button
        type="submit"
        variant={compact ? "outline" : "ghost"}
        size={compact ? "sm" : "md"}
        block
        disabled={pending}
        className={cn("text-danger", compact && "flex-1")}
      >
        {pending ? w.withdrawing : w.withdraw}
      </Button>
      {compact && state.error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
