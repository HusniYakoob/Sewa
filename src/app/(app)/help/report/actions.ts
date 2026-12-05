"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";

export interface ReportState {
  error?: string;
}

const CATEGORIES = ["payment", "quality", "safety", "no_show", "other"] as const;

export async function fileReport(
  _prev: ReportState,
  formData: FormData,
): Promise<ReportState> {
  const t = await getDictionary();
  const category = String(formData.get("category") ?? "");
  const subject = String(formData.get("subject") ?? "").trim();
  const details = String(formData.get("details") ?? "").trim();
  const bookingId = String(formData.get("booking_id") ?? "") || null;

  if (!CATEGORIES.includes(category as (typeof CATEGORIES)[number])) {
    return { error: t.account.report.chooseCategory };
  }
  if (!subject) return { error: t.account.report.tellUs };
  if (subject.length > 200 || details.length > 4000) return { error: t.account.report.shorten };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`report:${user.id}`, 10, 86400))) return { error: await tooMany() };

  let reportedUserId: string | null = null;
  let linkedBooking: string | null = null;
  if (bookingId) {
    const { data: booking } = await supabase
      .from("bookings")
      .select("buyer_id, seller:seller_profiles(user_id)")
      .eq("id", bookingId)
      .maybeSingle();
    if (booking) {
      linkedBooking = bookingId;
      const sellerUserId = (booking.seller as unknown as { user_id: string } | null)?.user_id;
      reportedUserId = booking.buyer_id === user.id ? (sellerUserId ?? null) : booking.buyer_id;
    }
  }

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    reported_user_id: reportedUserId,
    booking_id: linkedBooking,
    category,
    subject,
    details: details || null,
  });
  if (error) return { error: t.common.genericError };

  redirect("/help/report/sent");
}
