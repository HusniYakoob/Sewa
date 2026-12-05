import { notFound, redirect } from "next/navigation";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import { markPayoutFailed, markRunPaid } from "../../actions";
import { Notice, PageTitle, TypedConfirm, field } from "../../ui";

export default async function PayoutRunPage({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const { runId } = await params;
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  if (!isUuid(runId)) notFound();

  const { data: run } = await ctx.admin.from("payout_runs").select("*").eq("id", runId).maybeSingle();
  if (!run) notFound();
  const { data: payouts } = await ctx.admin
    .from("payouts")
    .select("id, amount, status, bank_account_name, bank_account_number, bank_name, bank_branch, failure_reason")
    .eq("run_id", runId)
    .order("amount", { ascending: false });

  const open = run.status === "open";

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub={`${run.payout_count} payouts · ${formatLKR(Number(run.total_amount))}`}>
        Payout Run, {formatDay(run.run_date)}
      </PageTitle>

      {open ? (
        <Card>
          <p className="font-semibold">1. Download the Bank File</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload it in your bank&rsquo;s bulk transfer page. If your bank needs its own
            template, copy the columns across.
          </p>
          <a
            href={`/admin/payouts/${runId}/file`}
            className="mt-3 inline-flex h-9 items-center rounded-lg border border-border px-3.5 text-sm font-bold"
          >
            Download File
          </a>
          <p className="mt-5 font-semibold">2. Mark the Run Paid</p>
          <p className="mt-1 text-sm text-muted-foreground">
            After the bank confirms the transfers, enter its reference.
          </p>
          <form action={markRunPaid} className="mt-3 flex flex-wrap items-center gap-2">
            <input type="hidden" name="run_id" value={runId} />
            <input name="bank_reference" required placeholder="Bank reference" className={field} />
            <TypedConfirm word="PAID" />
            <Button size="sm" type="submit">Mark Paid</Button>
          </form>
        </Card>
      ) : (
        <Card>
          <p className="text-sm">
            Paid on {run.paid_at ? formatDay(run.paid_at) : ""}. Bank reference{" "}
            <b>{run.bank_reference}</b>.
          </p>
        </Card>
      )}

      <ul className="mt-4 flex flex-col gap-2">
        {(payouts ?? []).map((p) => (
          <li key={p.id}>
            <Card className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold">{p.bank_account_name}</p>
                <p className="text-muted-foreground">
                  {p.bank_name}
                  {p.bank_branch ? `, ${p.bank_branch}` : ""} · {p.bank_account_number}
                </p>
                {p.failure_reason ? <p className="text-danger">{p.failure_reason}</p> : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold tabular-nums">{formatLKR(Number(p.amount))}</span>
                {p.status === "failed" ? (
                  <Badge variant="danger">Failed</Badge>
                ) : (
                  <form action={markPayoutFailed} className="flex items-center gap-1.5">
                    <input type="hidden" name="payout_id" value={p.id} />
                    <input type="hidden" name="run_id" value={runId} />
                    <input name="reason" placeholder="Reason" className={`${field} w-28`} />
                    <Button size="sm" variant="secondary" type="submit">Failed</Button>
                  </form>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
