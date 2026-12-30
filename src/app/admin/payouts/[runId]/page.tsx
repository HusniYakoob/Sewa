import { notFound, redirect } from "next/navigation";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { PAYOUT_FAILED } from "@/app/admin/reasons";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { markPayoutFailed, markRunPaid } from "../../actions";
import {
  CardHeading,
  Labelled,
  Metric,
  Notice,
  PageTitle,
  Table,
  field,
  rowButton,
  td,
  th,
  ActionPanel,
} from "../../ui";

export default async function PayoutRunPage({
  params,
  searchParams,
}: {
  params: Promise<{ runId: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const { runId } = await params;
  const { msg } = await searchParams;
  const ctx = await requireAdmin("payouts");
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
      <PageTitle
        back={{ href: "/admin/payouts", label: "Payouts" }}
        sub={`${run.payout_count} payouts · ${formatLKR(Number(run.total_amount))}`}
      >
        Payout Run, {formatDay(run.run_date)}
      </PageTitle>

      <div className="grid grid-cols-2 gap-[9px]">
        <Metric label="Payouts" value={run.payout_count} />
        <Metric label="Run total" value={formatLKR(Number(run.total_amount))} />
      </div>

      {open ? (
        <Card className="mt-4 p-[15px]">
          <CardHeading
            sub={
              <>
                Upload it in your bank&rsquo;s bulk transfer page. If your bank needs its own
                template, copy the columns across.
              </>
            }
          >
            1. Download the Bank File
          </CardHeading>
          <a
            href={`/admin/payouts/${runId}/file`}
            className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4 min-h-11" })}
          >
            <Icon name="download" /> Download File
          </a>
          <div className="mt-5 border-t border-border pt-5">
            <CardHeading sub="After the bank confirms the transfers, enter its reference.">
              2. Mark the Run Paid
            </CardHeading>
            <form action={markRunPaid} className="mt-4 flex flex-wrap items-end gap-[9px]">
              <input type="hidden" name="run_id" value={runId} />
              <Labelled label="Bank Reference">
                <input name="bank_reference" required placeholder="Bank reference" className={`${field} w-full sm:w-56`} />
              </Labelled>
              <Button
                size="sm"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "PAID",
                  title: "Mark This Run Paid?",
                  body: "Only after the bank confirms every transfer in the file. Each seller is told they have been paid.",
                  sureBody: "A run marked paid cannot be reopened. Payouts that failed must be marked Failed first.",
                  confirmLabel: "Mark Paid",
                }}
              >
                Mark Paid
              </Button>
            </form>
          </div>
        </Card>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-muted px-[15px] py-3.5 text-[13px]">
          <Badge variant="success">Paid</Badge>
          <p>
            Paid on {run.paid_at ? formatDay(run.paid_at) : ""}. Bank reference{" "}
            <b className="font-extrabold">{run.bank_reference}</b>.
          </p>
        </div>
      )}

      <div className="mt-6">
        <Table>
          <thead>
            <tr>
              <th className={th}>Account Name</th>
              <th className={th}>Bank</th>
              <th className={th}>Account Number</th>
              <th className={`${th} text-right`}>Amount</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {(payouts ?? []).map((p) => (
              <tr key={p.id}>
                <td className={td}>
                  <p className="font-bold">{p.bank_account_name}</p>
                  {p.failure_reason ? <p className="mt-0.5 text-danger">{p.failure_reason}</p> : null}
                </td>
                <td className={`${td} text-muted-foreground`}>
                  {p.bank_name}
                  {p.bank_branch ? `, ${p.bank_branch}` : ""}
                </td>
                <td className={`${td} tabular-nums`}>{p.bank_account_number}</td>
                <td className={`${td} whitespace-nowrap text-right font-extrabold tabular-nums`}>
                  {formatLKR(Number(p.amount))}
                </td>
                <td className={td}>
                  {p.status === "failed" ? (
                    <Badge variant="danger">Failed</Badge>
                  ) : (
                    <ActionPanel tone="danger" label="Mark Failed" className="w-full sm:w-[300px]">
                    <form action={markPayoutFailed} className="flex flex-col gap-[9px]">
                      <input type="hidden" name="payout_id" value={p.id} />
                      <input type="hidden" name="run_id" value={runId} />
                      <ReasonPicker reasons={PAYOUT_FAILED} maxLength={200} label="Why it failed" />
                      <Button
                        size="sm"
                        variant="secondary"
                        type="submit"
                        className={rowButton}
                        confirm={{
                          level: 2,
                          tone: "danger",
                          title: `Mark ${p.bank_account_name}'s Payout Failed?`,
                          body: `${formatLKR(Number(p.amount))} goes back to their available balance for the next run, and they are asked to check their bank details.`,
                          confirmLabel: "Mark Failed",
                        }}
                      >
                        Mark Failed
                      </Button>
                    </form>
                    </ActionPanel>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  );
}
