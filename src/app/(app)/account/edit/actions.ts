"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanImage } from "@/lib/server/images";
import { allow, TOO_MANY } from "@/lib/server/rate-limit";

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };
  if (!(await allow(`upload:${user.id}`, 30, 3600))) return { error: TOO_MANY };

  const img = await cleanImage(formData.get("file"), 512);
  if (!img.ok) return { error: img.error };

  const admin = createAdminClient();
  const path = `${user.id}/avatar.jpg`;
  const { error: upErr } = await admin.storage
    .from("avatars")
    .upload(path, img.data, { upsert: true, cacheControl: "3600", contentType: "image/jpeg" });
  if (upErr) return { error: "The photo could not be saved. Please try again." };

  const { data } = admin.storage.from("avatars").getPublicUrl(path);
  const url = `${data.publicUrl}?t=${Date.now()}`;

  const { error } = await admin.from("profiles").update({ avatar_url: url }).eq("id", user.id);
  if (error) return { error: "The photo could not be saved. Please try again." };

  revalidatePath("/account");
  revalidatePath("/home");
  return { url };
}

export async function updateProfile(
  _prev: EditProfileState,
  formData: FormData,
): Promise<EditProfileState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  if (!fullName) return { error: "Enter your name." };
  if (fullName.length > 80) return { error: "Enter a shorter name." };
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return { error: "Enter a valid email address." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, email: email || null })
    .eq("id", user.id);
  if (error) return { error: "Your changes could not be saved. Please try again." };

  redirect("/account");
}
