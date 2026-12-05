"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";

export interface SellerDetailsState {
  error?: string;
}

/** Save the seller's public bio and service areas. */
export async function updateSellerDetails(
  _prev: SellerDetailsState,
  formData: FormData,
): Promise<SellerDetailsState> {
  const t = await getDictionary();
  const description = String(formData.get("description") ?? "").trim();
  const areasRaw = String(formData.get("service_areas") ?? "");
  const serviceAreas = areasRaw
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((a) => a.slice(0, 60));
  if (description.length > 2000) return { error: t.seller.profile.errTooLong };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };

  const { error } = await supabase
    .from("seller_profiles")
    .update({ description, service_areas: serviceAreas })
    .eq("user_id", user.id);
  if (error) return { error: t.common.genericError };

  revalidatePath("/seller-profile");
  revalidatePath("/account");
  revalidatePath("/home");
  redirect("/account");
}
