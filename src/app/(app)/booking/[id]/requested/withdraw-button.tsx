"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { cancelBooking, type ActionState } from "../booking-actions";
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
      <button
        type="submit"
        disabled={pending}
        className="w-full text-center text-[13px] font-extrabold text-danger disabled:opacity-60"
      >
        {pending ? w.withdrawing : w.withdraw}
      </button>
    </form>
  );
}
