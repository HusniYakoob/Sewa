import "server-only";
import type { AdminClient } from "@/lib/server/guards";
import { matchPlaceText, type Place } from "@/lib/places";

export type BackfillPlan = {
  /** False when migration 0019 has not run yet (services has no place_id). */
  ready: boolean;
  /** Ads without a place that have a typed area. */
  total: number;
  /** Matched ads, grouped by place. */
  matches: { place: Place; ids: string[]; texts: string[] }[];
  /** Typed areas no place matched, with how many ads use each. */
  unmatched: { text: string; count: number }[];
};

/**
 * Ads saved before the places list (typed area, no place) and the place each
 * one's typed area means. Read with the service role; nothing is changed.
 */
export async function planBackfill(admin: AdminClient): Promise<BackfillPlan> {
  const { data, error } = await admin
    .from("services")
    .select("id, location_area")
    .is("place_id", null)
    .not("location_area", "is", null)
    .limit(10000);
  if (error) return { ready: false, total: 0, matches: [], unmatched: [] };
  const rows = (data ?? []) as { id: string; location_area: string | null }[];
  const byPlace = new Map<string, { place: Place; ids: string[]; texts: Set<string> }>();
  const missing = new Map<string, number>();
  let total = 0;
  for (const r of rows) {
    const text = (r.location_area ?? "").trim();
    if (!text) continue;
    total++;
    const place = matchPlaceText(text);
    if (!place) {
      missing.set(text, (missing.get(text) ?? 0) + 1);
      continue;
    }
    const m = byPlace.get(place.id) ?? { place, ids: [], texts: new Set<string>() };
    m.ids.push(r.id);
    m.texts.add(text);
    byPlace.set(place.id, m);
  }
  return {
    ready: true,
    total,
    matches: [...byPlace.values()]
      .map((m) => ({ place: m.place, ids: m.ids, texts: [...m.texts] }))
      .sort((a, b) => b.ids.length - a.ids.length),
    unmatched: [...missing.entries()].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count),
  };
}
