"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { getDictionary } from "@/i18n/server";

export interface VisitsState {
  error?: string;
  ok?: boolean;
}

/** Saves who the customer would like to come to their home: anyone, women or men. */
export async function saveVisits(_prev: VisitsState, formData: FormData): Promise<VisitsState> {
  const t = await getDictionary();
  const raw = String(formData.get("choice") ?? "");
  if (!["any", "women", "men"].includes(raw)) return { error: t.visits.errBad };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`visits:${user.id}`, 30, 3600))) return { error: await tooMany() };
  const { error } = await supabase
    .from("customer_prefs")
    .upsert(
      { user_id: user.id, provider_gender: raw === "any" ? null : raw, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) return { error: t.common.genericError };
  revalidatePath("/settings");
  revalidatePath("/browse");
  return { ok: true };
}
