"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { getBuyerPlace } from "@/lib/places";
import { allow, clientKey } from "@/lib/server/rate-limit";
import { parseFilters } from "./filters";
import { loadCatalog, resolveFilters, searchServices, withSavedGender } from "./search";

/**
 * How many ads match filters not applied yet (the "Show N Results" button in
 * the Filters sheet). Input is an address query string, read through the
 * same whitelist as the page; the search runs with the caller's own client,
 * so the database rules apply. Returns null when it cannot answer.
 */
export async function countResults(query: string): Promise<number | null> {
  if (typeof query !== "string" || query.length > 1000) return null;
  const profile = await getCurrentProfile();
  if (!profile) return null;
  if (!(await allow(`browse-count:${profile.id}:${await clientKey()}`, 120, 60))) return null;
  try {
    const supabase = await createClient();
    const [catalog, place] = await Promise.all([loadCatalog(supabase), getBuyerPlace().catch(() => null)]);
    const filters = resolveFilters(
      await withSavedGender(supabase, parseFilters(new URLSearchParams(query)), profile.id),
      catalog,
      place,
    );
    const { count } = await searchServices(supabase, filters, catalog, place, true);
    return count;
  } catch {
    return null;
  }
}
