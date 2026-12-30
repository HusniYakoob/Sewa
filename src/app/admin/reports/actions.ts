"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, isUuid, requireAdmin } from "@/lib/server/guards";

/** Move a report on: being looked at, or closed with what was done. */
export async function updateReport(formData: FormData) {
  const ctx = await requireAdmin("reports");
  if (!ctx) redirect("/home");
  const id = String(formData.get("report_id") ?? "");
  if (!isUuid(id)) redirect("/admin/reports");
  const what = String(formData.get("what") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  const back = (m: string) => redirect(`/admin/reports/${id}?msg=${encodeURIComponent(m)}`);
  if (what === "reviewing") {
    await ctx.admin.from("reports").update({ status: "reviewing" }).eq("id", id);
    await audit(ctx.admin, ctx.adminId, "report_reviewing", "report", id);
    revalidatePath(`/admin/reports/${id}`);
    back("Marked as being looked at.");
  }
  if (what === "resolve") {
    if (note.length < 5) back("Say what was done before closing the report.");
    await ctx.admin
      .from("reports")
      .update({ status: "resolved", resolved_at: new Date().toISOString(), resolved_by: ctx.adminId, resolution_note: note })
      .eq("id", id);
    await audit(ctx.admin, ctx.adminId, "report_resolved", "report", id, { note });
    revalidatePath(`/admin/reports/${id}`);
    back("Report closed.");
  }
  if (what === "reopen") {
    await ctx.admin.from("reports").update({ status: "open", resolved_at: null, resolved_by: null }).eq("id", id);
    await audit(ctx.admin, ctx.adminId, "report_reopened", "report", id);
    revalidatePath(`/admin/reports/${id}`);
    back("Report opened again.");
  }
  redirect(`/admin/reports/${id}`);
}
