"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { allow, tooMany } from "@/lib/server/rate-limit";

export type PrivacyRequestState = { error?: string; ok?: boolean };

const KINDS = ["copy", "correct", "erase", "object", "withdraw", "other"] as const;

/** Make a privacy request. The database keeps one open request of each kind. */
export async function submitPrivacyRequest(_prev: PrivacyRequestState, formData: FormData): Promise<PrivacyRequestState> {
  const t = await getDictionary();
  const w = t.privacyRequests;
  const kind = String(formData.get("kind") ?? "");
  const details = String(formData.get("details") ?? "").trim();
  if (!KINDS.includes(kind as (typeof KINDS)[number])) return { error: w.errKind };
  if (details.length < 5 || details.length > 2000) return { error: w.errDetails };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.genericError };
  if (!(await allow(`privacy:${user.id}`, 10, 3600))) return { error: await tooMany() };
  const { error } = await supabase.rpc("submit_privacy_request", { p_kind: kind, p_details: details });
  if (error) {
    if (/already_open/.test(error.message)) return { error: w.errOpen };
    if (/too_many/.test(error.message)) return { error: w.errMany };
    return { error: t.common.genericError };
  }
  revalidatePath("/settings/privacy/requests");
  return { ok: true };
}
