"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/i18n/server";
import { notify, sellerUserId } from "@/lib/server/notify";
import { textProblem } from "@/lib/server/content-check";
import { timeProblemFromError, timeProblemText, type TimeProblem } from "@/lib/service-hours";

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
  const noteProblem = await textProblem([note]);
  if (noteProblem) return { error: noteProblem };
  const proposed = new Date(`${date}T${time}:00+05:30`);
  // At least 2 hours ahead, so the pro has time to answer (an answer is only
  // accepted while the new time is an hour or more away).
  if (Number.isNaN(proposed.getTime()) || proposed.getTime() < Date.now() + 2 * 3600_000) {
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
    .select("id, status, seller_id, paid_hours, duration_hours")
    .eq("id", bookingId)
    .eq("buyer_id", user.id)
    .maybeSingle();
  if (!own || !["pending", "accepted"].includes(own.status)) {
    return { error: w.cannot };
  }
  const admin = createAdminClient();
  // The new time must fit Sewa's service hours and the seller's own days,
  // hours and holidays (checked again by the database).
  const { data: problem } = await admin.rpc("booking_time_problem", {
    p_seller: own.seller_id,
    p_start: proposed.toISOString(),
    p_hours: Number(own.paid_hours ?? own.duration_hours ?? 1),
  });
  if (problem) return { error: timeProblemText(problem as TimeProblem, t.booking.create) };
  const { error } = await admin
    .from("bookings")
    .update({
      reschedule_proposed_at: proposed.toISOString(),
      reschedule_requested_by: "buyer",
      reschedule_note: note || null,
    })
    .eq("id", bookingId)
    .eq("buyer_id", user.id);
  if (error) {
    const late = timeProblemFromError(error.message);
    return { error: late ? timeProblemText(late, t.booking.create) : t.common.genericError };
  }
  await notify(await sellerUserId(own.seller_id), "booking_time_proposed", {
    bookingId,
    data: { proposed_at: proposed.toISOString() },
  });

  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/bookings");
  redirect("/bookings");
}
