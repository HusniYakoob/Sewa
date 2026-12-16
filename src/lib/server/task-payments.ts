import type { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "@/lib/server/notify";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * A booking made from a task offer has been paid. The buyer already chose this
 * provider, so the booking starts accepted, without the usual request window.
 * The task is claimed first (open to assigned) so two paid offers can never both
 * win; if the task or the offer is no longer there, the caller refunds in full.
 */
export async function settleTaskPayment(
  admin: Admin,
  booking: { id: string; task_id: string; offer_id: string | null; seller_id: string },
  paidAt: string,
): Promise<"won" | "gone"> {
  if (!booking.offer_id) return "gone";
  const { data: task } = await admin
    .from("tasks")
    .update({ status: "assigned", accepted_offer_id: booking.offer_id, booking_id: booking.id, closed_at: paidAt })
    .eq("id", booking.task_id)
    .eq("status", "open")
    .select("id, title");
  const claimed = (task ?? [])[0] as { id: string; title: string } | undefined;
  if (!claimed) return "gone";

  const { data: offer } = await admin
    .from("task_offers")
    .update({ status: "accepted" })
    .eq("id", booking.offer_id)
    .eq("status", "active")
    .select("id");
  if (!offer?.length) {
    // The provider took the offer back in the meantime: the task opens again.
    await admin
      .from("tasks")
      .update({ status: "open", accepted_offer_id: null, booking_id: null, closed_at: null })
      .eq("id", claimed.id)
      .eq("status", "assigned");
    return "gone";
  }

  const { data: booked } = await admin
    .from("bookings")
    .update({ status: "accepted", paid_at: paidAt, accepted_at: paidAt, seller_approved_at: paidAt })
    .eq("id", booking.id)
    .eq("status", "pending")
    .is("paid_at", null)
    .select("id, scheduled_at");
  if (!booked?.length) {
    await admin.from("task_offers").update({ status: "active" }).eq("id", booking.offer_id).eq("status", "accepted");
    await admin
      .from("tasks")
      .update({ status: "open", accepted_offer_id: null, booking_id: null, closed_at: null })
      .eq("id", claimed.id)
      .eq("status", "assigned");
    return "gone";
  }

  // Everyone else who offered is told the task has been taken.
  const { data: others } = await admin
    .from("task_offers")
    .update({ status: "declined" })
    .eq("task_id", claimed.id)
    .eq("status", "active")
    .select("seller:seller_profiles(user_id)");
  const { data: winner } = await admin.from("seller_profiles").select("user_id").eq("id", booking.seller_id).maybeSingle();
  await notify((winner as { user_id: string } | null)?.user_id, "task_won", {
    bookingId: booking.id,
    data: { task: claimed.title },
    link: `/booking/${booking.id}`,
  });
  for (const o of (others ?? []) as unknown as { seller: { user_id: string } | null }[]) {
    await notify(o.seller?.user_id, "task_taken", { data: { task: claimed.title }, link: "/tasks/near" });
  }
  return "won";
}
