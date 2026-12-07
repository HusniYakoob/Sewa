"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanImage } from "@/lib/server/images";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { maintenanceMessage } from "@/lib/server/settings";
import { getDictionary } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { MAX_SERVICE_PHOTOS, servicePhotoUrl } from "./photo-url";

export interface ServicePhotoState {
  error?: string;
  photo?: { id: string; url: string };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in user's id and seller id, or null. */
async function currentSeller(): Promise<{ userId: string; sellerId: string } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("seller_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();
  return data ? { userId: user.id, sellerId: data.id as string } : null;
}

function refresh(serviceId: string) {
  revalidatePath(`/service/${serviceId}`);
  revalidatePath(`/services/${serviceId}/photos`);
}

/**
 * Add a portfolio photo to an ad the caller owns. The server re-encodes the
 * photo (removing location and camera data and proving it is a real image),
 * stores it in the service-photos bucket under the ad's folder with the
 * service role, and adds the row. The database refuses a seventh photo.
 */
export async function addServicePhoto(formData: FormData): Promise<ServicePhotoState> {
  const t = await getDictionary();
  const p = t.seller.photos;
  const serviceId = String(formData.get("service_id") ?? "");
  if (!UUID.test(serviceId)) return { error: p.errNotFound };

  const paused = await maintenanceMessage();
  if (paused) return { error: paused };

  const me = await currentSeller();
  if (!me) return { error: t.common.signedOut };
  if (!(await allow(`service-photo:${me.userId}`, 40, 3600))) return { error: await tooMany() };

  const admin = createAdminClient();
  const { data: service } = await admin
    .from("services")
    .select("id")
    .eq("id", serviceId)
    .eq("seller_id", me.sellerId)
    .maybeSingle();
  if (!service) return { error: p.errNotFound };

  const { data: existing } = await admin
    .from("service_photos")
    .select("sort_order")
    .eq("service_id", serviceId)
    .order("sort_order", { ascending: false });
  const rows = (existing ?? []) as { sort_order: number }[];
  if (rows.length >= MAX_SERVICE_PHOTOS) {
    return { error: fill(p.errFull, { max: MAX_SERVICE_PHOTOS }) };
  }

  const img = await cleanImage(formData.get("file"), 1600);
  if (!img.ok) return { error: img.error };

  const path = `${serviceId}/${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await admin.storage
    .from("service-photos")
    .upload(path, img.data, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (upErr) return { error: p.errSave };

  const { data: row, error } = await admin
    .from("service_photos")
    .insert({ service_id: serviceId, path, sort_order: (rows[0]?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !row) {
    // Do not leave a stored file without its row (for example when two
    // uploads raced for the last place).
    await admin.storage.from("service-photos").remove([path]);
    return {
      error: error?.code === "P0001" ? fill(p.errFull, { max: MAX_SERVICE_PHOTOS }) : p.errSave,
    };
  }

  refresh(serviceId);
  return { photo: { id: row.id as string, url: servicePhotoUrl(path) } };
}

/** Remove one portfolio photo from an ad the caller owns: the stored file and its row. */
export async function removeServicePhoto(photoId: string): Promise<ServicePhotoState> {
  const t = await getDictionary();
  const p = t.seller.photos;
  if (typeof photoId !== "string" || !UUID.test(photoId)) return { error: p.errRemove };

  const me = await currentSeller();
  if (!me) return { error: t.common.signedOut };
  if (!(await allow(`service-photo:${me.userId}`, 40, 3600))) return { error: await tooMany() };

  const admin = createAdminClient();
  const { data } = await admin
    .from("service_photos")
    .select("id, path, service_id, service:services(seller_id)")
    .eq("id", photoId)
    .maybeSingle();
  const photo = data as unknown as {
    id: string;
    path: string;
    service_id: string;
    service: { seller_id: string } | null;
  } | null;
  if (!photo || photo.service?.seller_id !== me.sellerId) return { error: p.errRemove };

  const { error: rmErr } = await admin.storage.from("service-photos").remove([photo.path]);
  if (rmErr) return { error: p.errRemove };
  const { error } = await admin.from("service_photos").delete().eq("id", photo.id);
  if (error) return { error: p.errRemove };

  refresh(photo.service_id);
  return {};
}
