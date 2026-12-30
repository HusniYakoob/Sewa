"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";

const PAGE = "/admin/flags";
const KINDS = ["shared_device", "refund_pattern", "pair_cancels"];

function back(msg: string): never {
  redirect(`${PAGE}?msg=${encodeURIComponent(msg)}`);
}

/** Mark a flag as checked, with what staff found. It comes back if its numbers grow. */
export async function markFlagChecked(formData: FormData) {
  const ctx = await requireAdmin("flags");
  if (!ctx) redirect("/home");
  const key = String(formData.get("key") ?? "").trim().slice(0, 300);
  const kind = String(formData.get("kind") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  const person = String(formData.get("person") ?? "");
  if (!key || !KINDS.includes(kind)) back("Flag not found.");
  if (note.length < 3) back("Write what you found, so the next person knows.");
  const { error } = await ctx.admin
    .from("fraud_flag_checks")
    .upsert({ flag_key: key, kind, note, checked_by: ctx.adminId, checked_at: new Date().toISOString() });
  if (error) back("The check could not be saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, "checked_fraud_flag", "user", isUuid(person) ? person : null, { note: `${kind}: ${note}`, changes: { key } });
  revalidatePath(PAGE);
  back("Marked as checked.");
}
