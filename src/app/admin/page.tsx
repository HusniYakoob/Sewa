import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { moneyView, nextPayoutDay, formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatLKR } from "@/lib/pricing";
import { recordProfitTransfer } from "./actions";
import { Money, Notice, PageTitle, TypedConfirm, field } from "./ui";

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
    { label: "Refunds to send", count: m.refundsToSendCount, href: "/admin/refunds" },
    { label: "Open disputes", count: m.disputesOpenCount, href: "/admin/refunds" },
    { label: "NIC checks", count: nicQueue.count ?? 0, href: "/admin/nic" },
    { label: "Open reports", count: reports.count ?? 0, href: "/admin/audit" },
  ];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub={`Next payout day: ${formatDay(nextPayoutDay())}`}>Money</PageTitle>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Set Aside</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">So Far</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Money label="Collected" value={m.collected} />
        <Money label="PayHere fees (est.)" value={m.gatewayFees} />
        <Money label="Payouts paid" value={m.payoutsPaid} />
        <Money label="Profit moved" value={m.profitMoved} />
      </div>

      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">To Do</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {queues.map((q) => (
          <Link key={q.label} href={q.href}>
            <Card className="hover:border-brand">
              <p className="text-sm text-muted-foreground">{q.label}</p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{q.count}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <p className="font-semibold">Record a Profit Transfer</p>
        <p className="mt-1 text-sm text-muted-foreground">
          After you move money from the Half Motion account to your own, record it here so the
          numbers above stay right. Up to {formatLKR(m.profitReady)}.
        </p>
        <form action={recordProfitTransfer} className="mt-3 flex flex-wrap items-center gap-2">
          <input name="amount" inputMode="decimal" required placeholder="Amount (LKR)" className={field} />
          <input name="bank_reference" placeholder="Bank reference" className={field} />
          <input name="note" placeholder="Note (optional)" className={field} />
          <TypedConfirm word="MOVE" />
          <Button size="sm" type="submit">Record</Button>
        </form>
        {(transfers.data ?? []).length ? (
          <ul className="mt-4 flex flex-col gap-1.5 text-sm">
            {(transfers.data ?? []).map((t) => (
              <li key={t.id} className="flex justify-between gap-3 text-muted-foreground">
                <span>
                  {formatDay(t.created_at)} · {t.bank_reference || "No reference"}
                  {t.note ? ` · ${t.note}` : ""}
                </span>
                <span className="font-mono tabular-nums">{formatLKR(Number(t.amount))}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <Card className="mt-3">
        <p className="font-semibold">Monthly Statement</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Every payment, refund, payout and profit transfer in a month, for your accountant.
        </p>
        <form action="/admin/statement" method="get" className="mt-3 flex items-center gap-2">
          <input type="month" name="month" defaultValue={month} className={field} />
          <Button size="sm" type="submit">Download</Button>
        </form>
      </Card>
    </div>
  );
}
