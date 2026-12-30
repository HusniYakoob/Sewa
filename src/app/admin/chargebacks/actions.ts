"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";
import { sendSoon } from "@/lib/server/notify";
import { formatLKR } from "@/lib/pricing";

const PAGE = "/admin/chargebacks";
const OUTCOMES = ["won", "lost_covered", "lost_taken_back"] as const;

function back(msg: string): never {
  redirect(`${PAGE}?msg=${encodeURIComponent(msg)}`);
}

/**
 * Settle a chargeback once PayHere tells Sewa the bank's decision. Won or
 * covered by Sewa: the seller's earning is released. Taken back: the seller's
 * earning for the job is taken back, up to the amount charged back.
 */
export async function settleChargeback(formData: FormData) {
  const ctx = await requireAdmin("chargebacks");
  if (!ctx) redirect("/home");
  const id = String(formData.get("id") ?? "");
  const outcome = String(formData.get("outcome") ?? "") as (typeof OUTCOMES)[number];
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  if (!isUuid(id) || !OUTCOMES.includes(outcome)) back("Choose what the bank decided.");
  if (note.length < 5) back("Write a short note for the record.");
  const { data, error } = await ctx.admin.rpc("settle_chargeback", {
    p_id: id,
    p_outcome: outcome,
    p_admin: ctx.adminId,
    p_note: note,
  });
  const res = (data ?? {}) as { ok?: boolean; error?: string; taken_back?: number };
  if (error || res.error) {
    back(
      res.error === "already_settled"
        ? "This chargeback was already settled."
        : res.error === "no_job"
          ? "This chargeback is not for a job, so nothing can be taken back from a seller."
          : "The chargeback could not be settled. Please try again.",
    );
  }
  await audit(ctx.admin, ctx.adminId, "settled_chargeback", "chargeback", id, { note: `${outcome}: ${note}` });
  sendSoon();
  revalidatePath(PAGE);
  revalidatePath("/admin/money");
  back(
    outcome === "lost_taken_back"
      ? `Settled. ${formatLKR(Number(res.taken_back ?? 0))} taken back from the seller.`
      : "Settled. The seller's earning is released.",
  );
}
