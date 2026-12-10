import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanImage } from "@/lib/server/images";

/** Only Google's own photo host is fetched, so a made-up URL in the metadata cannot send the server elsewhere. */
function googlePhotoUrl(user: User): URL | null {
  const meta = user.user_metadata ?? {};
  const raw = typeof meta.avatar_url === "string" ? meta.avatar_url : typeof meta.picture === "string" ? meta.picture : "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".googleusercontent.com")) return null;
    // Google sends a small square ("=s96-c"); ask for one big enough for a profile.
    url.pathname = url.pathname.replace(/=s\d+(-c)?$/, "=s512-c");
    return url;
  } catch {
    return null;
  }
}

/**
 * A Google account's photo, copied into Sewa's own avatars bucket the first
 * time the person reaches onboarding. The browser cannot show Google's
 * pictures (the page only loads images from Sewa and Supabase), and a copy
 * also keeps working when the Google one changes. Returns the new URL, or
 * null when there is no photo or it could not be copied, in which case the
 * person simply adds one themselves.
 */
export async function importSignupPhoto(user: User): Promise<string | null> {
  const url = googlePhotoUrl(user);
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const img = await cleanImage(new File([blob], "google.jpg", { type: blob.type || "image/jpeg" }), 512);
    if (!img.ok) return null;

    const admin = createAdminClient();
    const path = `${user.id}/avatar.jpg`;
    const { error: upErr } = await admin.storage
      .from("avatars")
      .upload(path, img.data, { upsert: true, cacheControl: "3600", contentType: "image/jpeg" });
    if (upErr) return null;
    const { data } = admin.storage.from("avatars").getPublicUrl(path);
    const publicUrl = `${data.publicUrl}?t=${Date.now()}`;
    // Only fills an empty photo, so a picture the person chose is never replaced.
    const { error } = await admin
      .from("profiles")
      .update({ avatar_url: publicUrl })
      .eq("id", user.id)
      .is("avatar_url", null);
    return error ? null : publicUrl;
  } catch {
    return null;
  }
}
