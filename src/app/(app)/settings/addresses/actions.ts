"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/server/guards";
import { getDictionary } from "@/i18n/server";
import { inSriLanka } from "@/lib/geo";

/** Remove one of your saved addresses. RLS keeps it to your own rows. */
export async function removeSavedAddress(id: string): Promise<{ error?: string }> {
  const t = await getDictionary();
  if (!isUuid(id)) return { error: t.common.genericError };
  const supabase = await createClient();
  const { error } = await supabase.from("saved_addresses").delete().eq("id", id);
  if (error) return { error: t.common.genericError };
  revalidatePath("/settings/addresses");
  return {};
}

/** Pin a saved address on the map, from where the phone is now. */
export async function pinSavedAddress(id: string, lat: number, lng: number): Promise<{ error?: string }> {
  const t = await getDictionary();
  if (!isUuid(id) || !Number.isFinite(lat) || !Number.isFinite(lng)) return { error: t.common.genericError };
  if (!inSriLanka(lat, lng)) return { error: t.setup.pinOutside };
  const supabase = await createClient();
  const { error } = await supabase
    .from("saved_addresses")
    .update({ lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 })
    .eq("id", id);
  if (error) return { error: t.common.genericError };
  revalidatePath("/settings/addresses");
  return {};
}

/** Take the map pin off a saved address. */
export async function unpinSavedAddress(id: string): Promise<{ error?: string }> {
  const t = await getDictionary();
  if (!isUuid(id)) return { error: t.common.genericError };
  const supabase = await createClient();
  const { error } = await supabase.from("saved_addresses").update({ lat: null, lng: null }).eq("id", id);
  if (error) return { error: t.common.genericError };
  revalidatePath("/settings/addresses");
  return {};
}
