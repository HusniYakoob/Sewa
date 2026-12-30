import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { compareVersions, isVersion } from "@/lib/versions";

export type AppPlatform = "android" | "ios";
export type AppVersionRow = { platform: AppPlatform; latest: string; minimum: string; store_url: string | null };
export type AppUpdate = { mode: "required" | "new"; installed: string; latest: string; storeUrl: string | null };

/** Tag for revalidateTag when the console saves new versions. */
export const APP_VERSIONS_TAG = "app-versions";

/**
 * The phone app the page is open in, from its browser identity
 * ("SewaApp/android/1.0.0", capacitor.config.ts), or null in a browser.
 * The version is missing only in builds made before it was added.
 */
export function appFromUserAgent(ua: string | null): { platform: AppPlatform; version: string | null } | null {
  const m = /SewaApp\/(android|ios)(?:\/([0-9.]{1,24}))?/.exec(ua ?? "");
  if (!m) return null;
  return { platform: m[1] as AppPlatform, version: isVersion(m[2]) ? m[2] : null };
}

/** Latest and Minimum for both apps (migration 0048), cached for 5 minutes. */
export const getAppVersions = unstable_cache(
  async (): Promise<AppVersionRow[]> => {
    const { data } = await createAdminClient().from("app_versions").select("platform, latest, minimum, store_url");
    return (data ?? []) as AppVersionRow[];
  },
  ["app-versions"],
  { revalidate: 300, tags: [APP_VERSIONS_TAG] },
);

/** Whether this app should be updated: required below Minimum, offered below Latest. */
export async function appUpdateFor(ua: string | null): Promise<AppUpdate | null> {
  const app = appFromUserAgent(ua);
  if (!app?.version) return null;
  try {
    const row = (await getAppVersions()).find((r) => r.platform === app.platform);
    if (!row) return null;
    const storeUrl = row.store_url;
    if (compareVersions(app.version, row.minimum) < 0) {
      return { mode: "required", installed: app.version, latest: row.latest, storeUrl };
    }
    if (compareVersions(app.version, row.latest) < 0) {
      return { mode: "new", installed: app.version, latest: row.latest, storeUrl };
    }
  } catch {
    // The app keeps working if the check cannot be made.
  }
  return null;
}
