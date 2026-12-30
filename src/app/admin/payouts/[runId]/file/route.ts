import { NextResponse } from "next/server";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { toCsv } from "@/lib/server/csv";

/**
 * The bulk transfer file for a payout run (CSV). Columns are the usual ones
 * Sri Lankan banks ask for; adjust to your bank's template when it is known.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
  const admin = await requireAdmin("payouts");
  if (!admin) return new NextResponse("Not found", { status: 404 });
  const { runId } = await ctx.params;
  if (!isUuid(runId)) return new NextResponse("Not found", { status: 404 });

  const { data: run } = await admin.admin
    .from("payout_runs")
    .select("run_date, status")
    .eq("id", runId)
    .maybeSingle();
  if (!run) return new NextResponse("Not found", { status: 404 });

  const { data } = await admin.admin
    .from("payouts")
    .select("id, amount, bank_account_name, bank_account_number, bank_name, bank_branch, bank_code, branch_code")
    .eq("run_id", runId)
    .neq("status", "failed")
    .order("amount", { ascending: false });

  const csv = toCsv(
    ["Beneficiary Name", "Account Number", "Bank", "Bank Code", "Branch", "Branch Code", "Amount (LKR)", "Reference"],
    (data ?? []).map((p) => [
      p.bank_account_name,
      p.bank_account_number,
      p.bank_name,
      p.bank_code ?? "",
      p.bank_branch ?? "",
      p.branch_code ?? "",
      Number(p.amount).toFixed(2),
      `SEWA ${String(p.id).slice(0, 8).toUpperCase()}`,
    ]),
  );
  await admin.admin.from("audit_logs").insert({
    admin_id: admin.adminId,
    action: "downloaded_payout_file",
    entity_type: "payout_run",
    entity_id: runId,
  });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sewa-payouts-${run.run_date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
