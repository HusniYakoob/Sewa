"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/server/guards";
import { allow } from "@/lib/server/rate-limit";
import { planBackfill } from "./backfill";

/**
 * One-off: give ads saved before the places list their place and
 * coordinates, from their typed area. Only ads without a place are touched,
 * the typed area is kept, and it is safe to run again.
 */
export async function fillPlaces() {
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  if (!(await allow(`admin-places:${ctx.adminId}`, 10, 3600))) {
    redirect("/admin/places?msg=" + encodeURIComponent("Too many runs. Please wait an hour."));
  }
  const plan = await planBackfill(ctx.admin);
  if (!plan.ready) redirect("/admin/places?msg=" + encodeURIComponent("Run migration 0019 first."));
  let filled = 0;
  let failed = 0;
  for (const m of plan.matches) {
    for (let i = 0; i < m.ids.length; i += 200) {
      const ids = m.ids.slice(i, i + 200);
      const { error } = await ctx.admin
        .from("services")
        .update({ place_id: m.place.id, lat: m.place.lat, lng: m.place.lng })
        .in("id", ids)
        .is("place_id", null);
      if (error) failed += ids.length;
      else filled += ids.length;
    }
  }
  await audit(ctx.admin, ctx.adminId, "places_backfill", "services", null, {
    note: `Filled in places for ${filled} ads; ${failed} failed; ${plan.unmatched.length} areas unmatched.`,
  });
  revalidatePath("/admin/places");
  revalidatePath("/home");
  const msg = failed
    ? `Filled in places for ${filled} ads. ${failed} could not be saved; run it again.`
    : `Filled in places for ${filled} ads.`;
  redirect("/admin/places?msg=" + encodeURIComponent(msg));
}
