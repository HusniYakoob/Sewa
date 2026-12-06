import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { moneyView, nextPayoutDay, formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { recordProfitTransfer } from "./actions";
import {
  CardHeading,
  Labelled,
  Money,
  Notice,
  PageTitle,
  RowItem,
  SectionTitle,
  Table,
  TypedConfirm,
  field,
  rowButton,
  td,
  th,
} from "./ui";

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const { admin } = ctx;
  const m = await moneyView(admin);

  const [nicQueue, reports, transfers] = await Promise.all([
    admin.from("nic_verifications").select("user_id", { count: "exact", head: true }).eq("status", "pending"),
    admin.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    admin
      .from("profit_transfers")
      .select("id, amount, bank_reference, note, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const month = new Date().toISOString().slice(0, 7);
  const queues = [
    { label: "Refunds to send", count: m.refundsToSendCount, href: "/admin/refunds", icon: "payments" },
    { label: "Open disputes", count: m.disputesOpenCount, href: "/admin/refunds", icon: "flag" },
    { label: "NIC checks", count: nicQueue.count ?? 0, href: "/admin/nic", icon: "verified" },
    { label: "Open reports", count: reports.count ?? 0, href: "/admin/audit", icon: "report" },
  ];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub={`Next payout day: ${formatDay(nextPayoutDay())}`}>Money</PageTitle>

      <div className="grid grid-cols-1 gap-[9px] sm:grid-cols-2">
        <Money
          label="Profit ready to move"
          value={m.profitReady}
          strong
          tone="success"
          hint="Safe to move to your own account after everything below is set aside."
        />
        <Money
          label="Should be in the Half Motion account"
          value={m.inAccount}
          hint="Collected, less PayHere fees (estimate), refunds sent, payouts paid and profit moved."
        />
      </div>

      <SectionTitle>Set Aside</SectionTitle>
      <div className="grid grid-cols-1 gap-[9px] sm:grid-cols-2">
        <Money
          label="Owed to sellers"
          value={m.owedToSellers}
          hint={`${formatLKR(m.sellerHeld)} in the 72-hour hold, ${formatLKR(m.sellerAvailable)} due next run, ${formatLKR(m.payoutsInRun)} in an open run.`}
        />
        <Money
          label="Refund buffer"
          value={m.heldForUpcoming}
          hint={`Paid for ${m.upcomingCount} ${m.upcomingCount === 1 ? "job" : "jobs"} not done yet. Refunded if cancelled.`}
        />
        <Money label="Refunds to send" value={m.refundsToSend} tone={m.refundsToSend > 0 ? "warning" : undefined} />
        <Money label="Open disputes" value={m.disputesOpen} hint="Set aside until each is decided." />
      </div>

      <SectionTitle>So Far</SectionTitle>
      <div className="grid grid-cols-2 gap-[9px] sm:grid-cols-4">
        <Money label="Collected" value={m.collected} />
        <Money label="PayHere fees (est.)" value={m.gatewayFees} />
        <Money label="Payouts paid" value={m.payoutsPaid} />
        <Money label="Profit moved" value={m.profitMoved} />
      </div>

      <SectionTitle>To Do</SectionTitle>
      <Card className="px-[15px] pb-1 pt-1">
        <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {queues.map((q) => (
            <li key={q.label}>
              <RowItem
                href={q.href}
                icon={q.icon}
                title={q.label}
                end={<span className="text-[17px] font-extrabold tabular-nums">{q.count}</span>}
              />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-9 p-[15px]">
        <CardHeading
          sub={
            <>
              After you move money from the Half Motion account to your own, record it here so the numbers
              above stay right. Up to {formatLKR(m.profitReady)}.
            </>
          }
        >
          Record a Profit Transfer
        </CardHeading>
        <form action={recordProfitTransfer} className="mt-4 flex flex-wrap items-end gap-[9px]">
          <Labelled label="Amount (LKR)">
            <input name="amount" inputMode="decimal" required placeholder="Amount (LKR)" className={`${field} w-40`} />
          </Labelled>
          <Labelled label="Bank Reference">
            <input name="bank_reference" placeholder="Bank reference" className={`${field} w-48`} />
          </Labelled>
          <Labelled label="Note" className="min-w-48 flex-1">
            <input name="note" placeholder="Note (optional)" className={`${field} w-full`} />
          </Labelled>
          <Labelled label="Confirm">
            <TypedConfirm word="MOVE" />
          </Labelled>
          <Button size="sm" type="submit" className={rowButton}>Record</Button>
        </form>
        {(transfers.data ?? []).length ? (
          <div className="mt-5">
            <Table>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Bank Reference</th>
                  <th className={th}>Note</th>
                  <th className={`${th} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(transfers.data ?? []).map((t) => (
                  <tr key={t.id}>
                    <td className={`${td} whitespace-nowrap`}>{formatDay(t.created_at)}</td>
                    <td className={td}>{t.bank_reference || "No reference"}</td>
                    <td className={`${td} text-muted-foreground`}>{t.note || ""}</td>
                    <td className={`${td} whitespace-nowrap text-right font-extrabold tabular-nums`}>
                      {formatLKR(Number(t.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : null}
      </Card>

      <Card className="mt-3 p-[15px]">
        <CardHeading sub="Every payment, refund, payout and profit transfer in a month, for your accountant.">
          Monthly Statement
        </CardHeading>
        <form action="/admin/statement" method="get" className="mt-4 flex flex-wrap items-end gap-[9px]">
          <Labelled label="Month">
            <input type="month" name="month" defaultValue={month} className={field} />
          </Labelled>
          <Button size="sm" type="submit" className={rowButton}>
            <Icon name="download" /> Download
          </Button>
        </form>
      </Card>
    </div>
  );
}
