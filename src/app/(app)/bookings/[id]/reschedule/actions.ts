"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/i18n/server";

export interface RescheduleState {
  error?: string;
}

/** Propose a new time for a booking; the pro must confirm before it changes. */
export async function requestReschedule(
  _prev: RescheduleState,
  formData: FormData,
): Promise<RescheduleState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const t = await getDictionary();
  const w = t.booking.reschedule;

  if (!bookingId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return { error: w.pickNew };
  }
  if (note.length > 500) return { error: w.shortenNote };
  const proposed = new Date(`${date}T${time}:00+05:30`);
  if (Number.isNaN(proposed.getTime()) || proposed.getTime() < Date.now()) {
    return { error: w.future };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };

  // Browsers cannot update bookings; the server checks the caller is the
  // buyer and that the booking is still upcoming, then records the proposal.
  const { data: own } = await supabase
    .from("bookings")
    .select("id, status")
    .eq("id", bookingId)
    .eq("buyer_id", user.id)
    .maybeSingle();
  if (!own || !["pending", "accepted"].includes(own.status)) {
    return { error: w.cannot };
  }
  const { error } = await createAdminClient()
    .from("bookings")
    .update({
      reschedule_proposed_at: proposed.toISOString(),
      reschedule_requested_by: "buyer",
      reschedule_note: note || null,
    })
    .eq("id", bookingId)
    .eq("buyer_id", user.id);
  if (error) return { error: t.common.genericError };

  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/bookings");
  redirect("/bookings");
}
