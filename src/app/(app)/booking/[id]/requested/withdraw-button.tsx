"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { cancelBooking, type ActionState } from "../booking-actions";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";

export function WithdrawButton({ bookingId }: { bookingId: string }) {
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
      onSubmit={(e) => {
        if (!confirm(w.withdrawConfirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="booking_id" value={bookingId} />
      <Button type="submit" variant="ghost" block disabled={pending} className="text-danger">
        {pending ? w.withdrawing : w.withdraw}
      </Button>
    </form>
  );
}
