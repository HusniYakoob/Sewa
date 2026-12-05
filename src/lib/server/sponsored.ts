import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isOn } from "./settings";

/**
 * Ids of ads with a paid boost running now (shown first, marked Sponsored).
 * Empty while the Boosted Listings switch is off. Only active ads of sellers
 * who are not paused can appear, because the ad itself must still be visible.
 */
export async function sponsoredServiceIds(limit = 2): Promise<string[]> {
  if (!(await isOn("boosts"))) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("boosts")
    .select("service_id")
    .eq("status", "active")
    .gt("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(50);
  const ids = Array.from(new Set((data ?? []).map((b) => b.service_id as string)));
  // Rotate fairly among everyone who paid, so no single seller always wins.
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, Math.max(limit * 5, limit));
}
