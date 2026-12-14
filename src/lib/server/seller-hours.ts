import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isoDay, readWorkingHours, type Holiday, type WorkingHours } from "@/lib/service-hours";

/**
 * A seller's working hours and the holidays still to come, for the booking
 * screens. Read separately from the rest of the page, so a problem here only
 * means the seller's own days are not greyed out (the server still checks).
 */
export async function sellerHours(sellerId: string | null | undefined): Promise<{
  workingHours: WorkingHours | null;
  holidays: Holiday[];
}> {
  if (!sellerId) return { workingHours: null, holidays: [] };
  const admin = createAdminClient();
  const [{ data: profile }, { data: holidays }] = await Promise.all([
    admin.from("seller_profiles").select("working_hours").eq("id", sellerId).maybeSingle(),
    admin
      .from("seller_holidays")
      .select("id, starts_on, ends_on, note")
      .eq("seller_id", sellerId)
      .gte("ends_on", isoDay(new Date()))
      .order("starts_on"),
  ]);
  return {
    workingHours: profile && "working_hours" in profile ? readWorkingHours(profile.working_hours) : null,
    holidays: (holidays ?? []) as Holiday[],
  };
}
