import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { servicePhotoUrl } from "@/app/(app)/services/photo-url";

/**
 * The first portfolio photo of each service, for the service cards on Home,
 * Browse and Saved (service id to public link). A separate small query, so a
 * card still shows its category picture if the photos table is not there yet
 * or the query fails.
 */
export async function coverPhotos(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  const covers = new Map<string, string>();
  if (ids.length === 0) return covers;
  const { data, error } = await supabase
    .from("service_photos")
    .select("service_id, path, sort_order")
    .in("service_id", ids)
    .order("sort_order", { ascending: true });
  if (error || !data) return covers;
  for (const row of data as { service_id: string; path: string }[]) {
    if (!covers.has(row.service_id)) covers.set(row.service_id, servicePhotoUrl(row.path));
  }
  return covers;
}
