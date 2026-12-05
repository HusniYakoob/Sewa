import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { decideDispute, markRefundSent } from "../actions";
import { Notice, PageTitle, field } from "../ui";

const KIND: Record<string, string> = {
  decline: "Provider declined",
  expiry: "No answer in time",
  cancellation: "Cancelled",
  late_payment: "Paid after the request closed",
  dispute: "Dispute",
};

type RefundRow = {
  id: string;
  amount: number;
  kind: string;
  explanation: string | null;
  reason: string;
  status: string;
  created_at: string;
  booking_id: string;
  payment: { payhere_payment_id: string | null; amount: number } | null;
};

export default async function AdminRefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");

  const select =
    "id, amount, kind, explanation, reason, status, created_at, booking_id, payment:payments(payhere_payment_id, amount)";
  const [{ data: toSend }, { data: disputes }] = await Promise.all([
    ctx.admin.from("refunds").select(select).in("status", ["approved", "processing"]).order("created_at"),
    ctx.admin.from("refunds").select(select).eq("status", "pending").order("created_at"),
  ]);
  const send = (toSend ?? []) as unknown as RefundRow[];
  const open = (disputes ?? []) as unknown as RefundRow[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Refunds Sewa owes by its rules go straight to the list to send. Disputes need your decision first.">
        Refunds
      </PageTitle>

      <h2 className="mb-2 text-sm font-bold text-muted-foreground">To Send in PayHere</h2>
      {send.length === 0 ? (
        <EmptyState icon="task_alt" title="Nothing to send" />
      ) : (
        <ul className="flex flex-col gap-2">
          {send.map((r) => (
            <li key={r.id}>
              <Card className="text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{KIND[r.kind] ?? r.kind}</p>
                    <p className="text-muted-foreground">
                      {formatDay(r.created_at)} · PayHere payment {r.payment?.payhere_payment_id ?? "unknown"}
                    </p>
                    {r.explanation ? <p className="mt-1 text-muted-foreground">{r.explanation}</p> : null}
                  </div>
                  <span className="font-mono font-bold tabular-nums">{formatLKR(Number(r.amount))}</span>
                </div>
                <form action={markRefundSent} className="mt-3 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="refund_id" value={r.id} />
                  <input name="reference" required placeholder="PayHere refund reference" className={field} />
                  <Button size="sm" type="submit">Mark Sent</Button>
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Disputes</h2>
      {open.length === 0 ? (
        <EmptyState icon="gavel" title="No open disputes" />
      ) : (
        <ul className="flex flex-col gap-2">
          {open.map((r) => (
            <li key={r.id}>
              <Card className="text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      Booking {r.booking_id.slice(0, 8).toUpperCase()} <Badge variant="warning">{r.reason}</Badge>
                    </p>
                    <p className="text-muted-foreground">Reported {formatDay(r.created_at)}</p>
                    {r.explanation ? <p className="mt-1">{r.explanation}</p> : null}
                  </div>
                  <span className="font-mono font-bold tabular-nums">{formatLKR(Number(r.amount))}</span>
                </div>
                <form action={decideDispute} className="mt-3 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="refund_id" value={r.id} />
                  <input
                    name="amount"
                    inputMode="decimal"
                    defaultValue={Number(r.amount).toFixed(2)}
                    aria-label="Refund amount"
                    className={`${field} w-32`}
                  />
                  <input name="note" placeholder="Note for the record" className={field} />
                  <Button size="sm" type="submit" name="decision" value="refund">Refund</Button>
                  <Button size="sm" variant="secondary" type="submit" name="decision" value="reject">
                    No Refund
                  </Button>
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
