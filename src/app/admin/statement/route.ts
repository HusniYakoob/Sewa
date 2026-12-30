import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/guards";
import { toCsv } from "@/lib/server/csv";

/** Monthly statement as a spreadsheet file (CSV). Admins only. */
export async function GET(req: Request) {
  const ctx = await requireAdmin("money");
  if (!ctx) return new NextResponse("Not found", { status: 404 });
  const month = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(month)) return new NextResponse("Choose a month", { status: 400 });
  const { data, error } = await ctx.admin.rpc("monthly_statement", { p_month: `${month}-01` });
  if (error) return new NextResponse("Could not build the statement", { status: 500 });
  const rows = (data ?? []) as {
    happened_at: string;
    kind: string;
    reference: string;
    description: string;
    amount: number;
  }[];
  const csv = toCsv(
    ["Date (Sri Lanka)", "Type", "Reference", "Description", "Amount (LKR)"],
    rows.map((r) => [
      new Date(r.happened_at).toLocaleString("en-GB", { timeZone: "Asia/Colombo" }),
      r.kind,
      r.reference,
      r.description,
      Number(r.amount).toFixed(2),
    ]),
  );
  await ctx.admin.from("audit_logs").insert({
    admin_id: ctx.adminId,
    action: "downloaded_statement",
    entity_type: "statement",
    note: month,
  });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sewa-statement-${month}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
