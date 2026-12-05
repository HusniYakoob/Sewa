"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanImage } from "@/lib/server/images";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";

export interface EditProfileState {
  error?: string;
}

export interface AvatarUploadState {
  error?: string;
  url?: string;
}

/**
 * Upload a new profile photo. The server re-encodes it (which removes location
 * and camera data and proves it is a real image), stores it in the avatars
 * bucket under the person's own folder, and saves the link on the profile.
 */
export async function uploadAvatar(formData: FormData): Promise<AvatarUploadState> {
  const t = await getDictionary();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`upload:${user.id}`, 30, 3600))) return { error: await tooMany() };

  const img = await cleanImage(formData.get("file"), 512);
  if (!img.ok) return { error: img.error };

  const admin = createAdminClient();
  const path = `${user.id}/avatar.jpg`;
  const { error: upErr } = await admin.storage
    .from("avatars")
    .upload(path, img.data, { upsert: true, cacheControl: "3600", contentType: "image/jpeg" });
  if (upErr) return { error: t.account.edit.photoNotSaved };

  const { data } = admin.storage.from("avatars").getPublicUrl(path);
  const url = `${data.publicUrl}?t=${Date.now()}`;

  const { error } = await admin.from("profiles").update({ avatar_url: url }).eq("id", user.id);
  if (error) return { error: t.account.edit.photoNotSaved };

  revalidatePath("/account");
  revalidatePath("/home");
  return { url };
}

export async function updateProfile(
  _prev: EditProfileState,
  formData: FormData,
): Promise<EditProfileState> {
  const t = await getDictionary();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  if (!fullName) return { error: t.account.edit.nameRequired };
  if (fullName.length > 80) return { error: t.account.edit.nameTooLong };
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return { error: t.account.edit.emailInvalid };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, email: email || null })
    .eq("id", user.id);
  if (error) return { error: t.account.edit.notSaved };

  redirect("/account");
}
