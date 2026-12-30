"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { placeById } from "@/lib/places";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { cleanImage } from "@/lib/server/images";
import { maintenanceMessage } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";
import { textProblem } from "@/lib/server/content-check";
import { HANDLE_RE, portfolioLimit, sellerPhotoUrl } from "@/lib/seller-page";

export interface SellerFormState {
  error?: string;
  ok?: boolean;
}

const MAX_AREAS = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in seller: user id and seller row id, or null. */
async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("seller_profiles")
    .select("id, handle, plan:plans(key, portfolio_limit)")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as {
    id: string;
    handle: string | null;
    plan: { key: string; portfolio_limit: number | null } | null;
  };
  return { supabase, userId: user.id, sellerId: row.id, handle: row.handle, plan: row.plan };
}

function refreshPublic(sellerId: string, handle?: string | null) {
  revalidatePath("/seller-profile", "layout");
  revalidatePath(`/seller/${sellerId}`);
  if (handle) revalidatePath(`/s/${handle}`);
  revalidatePath("/account");
}

/** Headline and About: the public words at the top of the profile and card. */
export async function saveAbout(_prev: SellerFormState, formData: FormData): Promise<SellerFormState> {
  const t = await getDictionary();
  const headline = String(formData.get("headline") ?? "").trim().replace(/\s+/g, " ");
  const description = String(formData.get("description") ?? "").trim();
  const rawGender = formData.get("gender");
  // Missing (an older page) leaves it as it is; empty means Prefer Not to Say.
  const gender = rawGender === null ? undefined : String(rawGender);
  if (gender !== undefined && !["", "woman", "man"].includes(gender)) return { error: t.visits.errBad };
  if (headline.length > 80) return { error: t.sp.about.errHeadline };
  if (description.length > 2000) return { error: t.seller.profile.errTooLong };
  const problem = await textProblem([headline, description], { contacts: true });
  if (problem) return { error: problem };

  const s = await me();
  if (!s) return { error: t.common.signedOut };
  if (!(await allow(`seller-profile:${s.userId}`, 30, 3600))) return { error: await tooMany() };
  const { error } = await s.supabase
    .from("seller_profiles")
    .update({
      headline: headline || null,
      description,
      ...(gender === undefined ? {} : { gender: gender || null }),
    })
    .eq("id", s.sellerId);
  if (error) return { error: t.common.genericError };
  refreshPublic(s.sellerId, s.handle);
  redirect("/seller-profile");
}

/**
 * Service areas. Areas are chosen from the places list (`area_id`, saved as
 * the place's name, so everything that reads service_areas keeps working);
 * areas typed before the list existed (`area_keep`) stay only if the seller
 * already had them.
 */
export async function saveAreas(_prev: SellerFormState, formData: FormData): Promise<SellerFormState> {
  const t = await getDictionary();
  const s = await me();
  if (!s) return { error: t.common.signedOut };
  if (!(await allow(`seller-profile:${s.userId}`, 30, 3600))) return { error: await tooMany() };

  const { data: current } = await s.supabase
    .from("seller_profiles")
    .select("service_areas")
    .eq("id", s.sellerId)
    .maybeSingle();
  const had = new Set<string>(((current?.service_areas ?? []) as string[]).map(String));
  const kept = formData
    .getAll("area_keep")
    .map((v) => String(v))
    .filter((v) => had.has(v));
  const chosen = formData
    .getAll("area_id")
    .slice(0, MAX_AREAS)
    .map((v) => placeById(String(v))?.name)
    .filter((v): v is string => Boolean(v));
  const serviceAreas = [...new Set([...kept, ...chosen])].slice(0, MAX_AREAS);

  const { error } = await s.supabase
    .from("seller_profiles")
    .update({ service_areas: serviceAreas })
    .eq("id", s.sellerId);
  if (error) return { error: t.common.genericError };
  refreshPublic(s.sellerId, s.handle);
  revalidatePath("/home");
  redirect("/seller-profile");
}

/** The profile address: /s/<handle>. */
export async function saveHandle(_prev: SellerFormState, formData: FormData): Promise<SellerFormState> {
  const t = await getDictionary();
  const w = t.sp.share;
  const handle = String(formData.get("handle") ?? "").trim().toLowerCase();
  if (!HANDLE_RE.test(handle) || handle.includes("--")) return { error: w.handleBad };
  const problem = await textProblem([handle.replace(/-/g, " ")], { contacts: true });
  if (problem) return { error: problem };

  const s = await me();
  if (!s) return { error: t.common.signedOut };
  if (s.handle === handle) return { ok: true };
  if (!(await allow(`seller-handle:${s.userId}`, 10, 86400))) return { error: await tooMany() };
  const { error } = await s.supabase.from("seller_profiles").update({ handle }).eq("id", s.sellerId);
  if (error) {
    return {
      error: error.code === "23505" ? w.handleTaken : error.code === "23514" ? w.handleBad : t.common.genericError,
    };
  }
  refreshPublic(s.sellerId, s.handle);
  revalidatePath(`/s/${handle}`);
  return { ok: true };
}

/** Public or Private. */
export async function saveVisibility(_prev: SellerFormState, formData: FormData): Promise<SellerFormState> {
  const t = await getDictionary();
  const value = String(formData.get("visibility") ?? "");
  if (value !== "public" && value !== "private") return { error: t.common.genericError };
  const s = await me();
  if (!s) return { error: t.common.signedOut };
  if (!(await allow(`seller-profile:${s.userId}`, 30, 3600))) return { error: await tooMany() };
  const { error } = await s.supabase
    .from("seller_profiles")
    .update({ profile_public: value === "public" })
    .eq("id", s.sellerId);
  if (error) return { error: t.common.genericError };
  refreshPublic(s.sellerId, s.handle);
  return { ok: true };
}

export interface WorkPhotoState {
  error?: string;
  photo?: { id: string; url: string };
}

/**
 * Add a work photo. The server re-encodes it (removing location and camera
 * data and proving it is a real image), stores it in seller-photos under the
 * seller's folder and adds the row; the database holds the plan's limit.
 */
export async function addWorkPhoto(formData: FormData): Promise<WorkPhotoState> {
  const t = await getDictionary();
  const w = t.sp.photos;
  const paused = await maintenanceMessage();
  if (paused) return { error: paused };
  const s = await me();
  if (!s) return { error: t.common.signedOut };
  if (!(await allow(`seller-photo:${s.userId}`, 60, 3600))) return { error: await tooMany() };

  const admin = createAdminClient();
  const limit = portfolioLimit(s.plan?.key, s.plan?.portfolio_limit);
  const { data: existing } = await admin
    .from("seller_photos")
    .select("sort_order")
    .eq("seller_id", s.sellerId)
    .order("sort_order", { ascending: false });
  const rows = (existing ?? []) as { sort_order: number }[];
  if (rows.length >= limit) return { error: w.errFull };

  const img = await cleanImage(formData.get("file"), 1600);
  if (!img.ok) return { error: img.error };
  const path = `${s.sellerId}/${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await admin.storage
    .from("seller-photos")
    .upload(path, img.data, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (upErr) return { error: w.errSave };

  const { data: row, error } = await admin
    .from("seller_photos")
    .insert({ seller_id: s.sellerId, path, sort_order: (rows[0]?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !row) {
    // Do not leave a stored file without its row (two uploads raced for the last place).
    await admin.storage.from("seller-photos").remove([path]);
    return { error: error?.code === "23514" ? w.errFull : w.errSave };
  }
  refreshPublic(s.sellerId, s.handle);
  return { photo: { id: row.id as string, url: sellerPhotoUrl(path) } };
}

/** Remove one of your work photos: the stored file and its row. */
export async function removeWorkPhoto(photoId: string): Promise<WorkPhotoState> {
  const t = await getDictionary();
  const w = t.sp.photos;
  if (typeof photoId !== "string" || !UUID.test(photoId)) return { error: w.errRemove };
  const s = await me();
  if (!s) return { error: t.common.signedOut };
  if (!(await allow(`seller-photo:${s.userId}`, 60, 3600))) return { error: await tooMany() };
  const admin = createAdminClient();
  const { data } = await admin
    .from("seller_photos")
    .select("id, path")
    .eq("id", photoId)
    .eq("seller_id", s.sellerId)
    .maybeSingle();
  if (!data) return { error: w.errRemove };
  const { error } = await admin.from("seller_photos").delete().eq("id", photoId);
  if (error) return { error: w.errRemove };
  await admin.storage.from("seller-photos").remove([data.path as string]);
  refreshPublic(s.sellerId, s.handle);
  return {};
}
