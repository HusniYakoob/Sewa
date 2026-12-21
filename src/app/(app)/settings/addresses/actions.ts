"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/server/guards";
import { getDictionary } from "@/i18n/server";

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
