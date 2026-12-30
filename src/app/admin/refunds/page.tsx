import Link from "next/link";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { REFUND_NOTE } from "@/app/admin/reasons";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { decideDispute, markRefundSent } from "../actions";
import {
  Labelled,
  Notice,
  PageTitle,
  SectionTitle,
  Table,
  field,
  rowButton,
  td,
  th,
} from "../ui";
import { REFUND_KIND, bookingRef } from "../bookings/shared";

const KIND = REFUND_KIND;

type RefundRow = {
  id: string;
  amount: number;
  credit_amount: number;
  kind: string;
  explanation: string | null;
  reason: string;
  status: string;
  created_at: string;
  booking_id: string;
  payment: { payhere_payment_id: string | null; amount: number } | null;
};

/** What PayHere sends back to the card: the refund less any part returned as Sewa Credit. */
function cardPart(r: RefundRow): number {
  return Math.round((Number(r.amount) - Number(r.credit_amount ?? 0)) * 100) / 100;
}

export default async function AdminRefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("disputes");
  if (!ctx) redirect("/home");

  const select =
    "id, amount, credit_amount, kind, explanation, reason, status, created_at, booking_id, payment:payments(payhere_payment_id, amount)";
  const [{ data: toSend }, { data: disputes }] = await Promise.all([
    ctx.admin.from("refunds").select(select).in("status", ["approved", "processing"]).order("created_at"),
    ctx.admin.from("refunds").select(select).eq("status", "pending").order("created_at"),
  ]);
  const send = (toSend ?? []) as unknown as RefundRow[];
  const open = (disputes ?? []) as unknown as RefundRow[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub="Refunds Sewa owes by its rules go straight to the list to send. Disputes need your decision first."
      >
        Refunds
      </PageTitle>

      <SectionTitle first>To Send in PayHere</SectionTitle>
      {send.length === 0 ? (
        <EmptyState icon="task_alt" title="Nothing to send" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Reason</th>
              <th className={th}>Date</th>
              <th className={th}>PayHere Payment</th>
              <th className={`${th} text-right`}>To the Card</th>
              <th className={th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {send.map((r) => (
              <tr key={r.id}>
                <td className={td}>
                  <p className="font-bold">{KIND[r.kind] ?? r.kind}</p>
                  {r.explanation ? <p className="mt-0.5 max-w-xs text-muted-foreground">{r.explanation}</p> : null}
                </td>
                <td className={`${td} whitespace-nowrap`}>{formatDay(r.created_at)}</td>
                <td className={`${td} tabular-nums`}>{r.payment?.payhere_payment_id ?? "unknown"}</td>
                <td className={`${td} whitespace-nowrap text-right font-extrabold tabular-nums`}>
                  {formatLKR(cardPart(r))}
                  {Number(r.credit_amount) > 0 ? (
                    <p className="mt-0.5 text-[11px] font-bold text-muted-foreground">
                      + {formatLKR(Number(r.credit_amount))} already back as credit
                    </p>
                  ) : null}
                </td>
                <td className={td}>
                  <form action={markRefundSent} className="flex items-center gap-1.5">
                    <input type="hidden" name="refund_id" value={r.id} />
                    <input
                      name="reference"
                      required
                      placeholder="PayHere refund reference"
                      aria-label="PayHere refund reference"
                      className={`${field} w-full sm:w-52`}
                    />
                    <Button
                      size="sm"
                      type="submit"
                      className={`${rowButton} whitespace-nowrap`}
                      confirm={{
                        level: 2,
                        title: `Mark ${formatLKR(cardPart(r))} as Sent?`,
                        body: "Only after PayHere shows the refund as done. The customer is told their money is on the way.",
                        sureBody: "Check the PayHere refund reference you typed. This cannot be marked unsent from the console.",
                        confirmLabel: "Mark Sent",
                      }}
                    >
                      Mark Sent
                    </Button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <SectionTitle>Disputes</SectionTitle>
      {open.length === 0 ? (
        <EmptyState icon="gavel" title="No open disputes" />
      ) : (
        <ul className="flex flex-col gap-3">
          {open.map((r) => (
            <li key={r.id}>
              <Card className="p-[15px]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-base font-extrabold">
                      <Link href={`/admin/bookings/${r.booking_id}`} className="underline-offset-2 hover:underline">
                        Booking {bookingRef(r.booking_id)}
                      </Link>{" "}
                      <Badge variant="warning">{r.reason}</Badge>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Reported {formatDay(r.created_at)}</p>
                    {r.explanation ? <p className="mt-2 text-[13px]">{r.explanation}</p> : null}
                  </div>
                  <span className="whitespace-nowrap text-[17px] font-extrabold tabular-nums">
                    {formatLKR(Number(r.amount))}
                  </span>
                </div>
                <form
                  action={decideDispute}
                  className="mt-4 flex flex-wrap items-end gap-[9px] border-t border-border pt-4"
                >
                  <input type="hidden" name="refund_id" value={r.id} />
                  <Labelled label="Refund Amount">
                    <input
                      name="amount"
                      inputMode="decimal"
                      defaultValue={Number(r.amount).toFixed(2)}
                      aria-label="Refund amount"
                      className={`${field} w-full sm:w-36`}
                    />
                  </Labelled>
                  <ReasonPicker name="note" reasons={REFUND_NOTE} label="Note for the record" placeholder="Or type a note for the record" />
                  <Button
                    size="sm"
                    type="submit"
                    name="decision"
                    value="refund"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      title: "Refund the Customer?",
                      body: "The amount in the box goes back to the customer. Anything not refunded is shared like a normal job. Both are told.",
                      sureBody: "This decides the dispute for good. Check the amount once more.",
                      confirmLabel: "Refund",
                    }}
                  >
                    Refund
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="submit"
                    name="decision"
                    value="reject"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      tone: "danger",
                      title: "Decide With No Refund?",
                      body: "The customer gets nothing back and the provider is paid as normal. Both are told.",
                      sureBody: "This decides the dispute for good.",
                      confirmLabel: "No Refund",
                    }}
                  >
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
