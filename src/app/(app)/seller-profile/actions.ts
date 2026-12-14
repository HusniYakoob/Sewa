"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { placeById } from "@/lib/places";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";
import { textProblem } from "@/lib/server/content-check";

export interface SellerDetailsState {
  error?: string;
}

const MAX_AREAS = 20;

/**
 * Save the seller's public bio and service areas. Areas are chosen from the
 * places list (`area_id`, saved as the place's name, so everything that
 * reads service_areas keeps working); areas typed before the list existed
 * (`area_keep`) stay only if the seller already had them.
 */
export async function updateSellerDetails(
  _prev: SellerDetailsState,
  formData: FormData,
): Promise<SellerDetailsState> {
  const t = await getDictionary();
  const description = String(formData.get("description") ?? "").trim();
  if (description.length > 2000) return { error: t.seller.profile.errTooLong };
  const bioProblem = await textProblem([description], { contacts: true });
  if (bioProblem) return { error: bioProblem };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`seller-profile:${user.id}`, 30, 3600))) return { error: await tooMany() };

  const { data: current } = await supabase
    .from("seller_profiles")
    .select("service_areas")
    .eq("user_id", user.id)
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
