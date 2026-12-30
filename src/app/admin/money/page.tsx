import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { moneyView, nextPayoutDay, formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { recordProfitTransfer, runMoneyCheckNow } from "../actions";
import {
  CardHeading,
  Labelled,
  Money,
  Notice,
  PageTitle,
  SectionTitle,
  Table,
  field,
  rowButton,
  td,
  th,
} from "../ui";

/** What each nightly check means, and where to fix it. */
const MONEY_CHECKS: Record<string, { label: string; href?: string }> = {
  overpaid_sellers: { label: "Sellers paid more than they earned", href: "/admin/payouts" },
  payments_not_applied: { label: "Payments taken but the booking is not marked paid", href: "/admin/bookings" },
  stuck_payouts: { label: "Payouts approved over 7 days ago and not sent", href: "/admin/payouts" },
  stuck_refunds: { label: "Refunds approved over 3 days ago and not sent", href: "/admin/refunds" },
  failed_payouts: { label: "Payouts that bounced in the last day", href: "/admin/payouts" },
  failed_messages: { label: "Emails or texts that failed three times" },
};

export default async function AdminMoney({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("money");
  if (!ctx) redirect("/home");
  const { admin } = ctx;
  const m = await moneyView(admin);

  const transfers = await admin
    .from("profit_transfers")
    .select("id, amount, bank_reference, note, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  const month = new Date().toISOString().slice(0, 7);

  // The nightly check (20:30 UTC, 2 AM in Sri Lanka) and bank details still in their 48-hour wait.
  const [{ data: lastCheck }, { count: onHold }] = await Promise.all([
    admin.from("money_checks").select("ran_at, problems").order("ran_at", { ascending: false }).limit(1).maybeSingle(),
    admin
      .from("seller_payout_accounts")
      .select("seller_id", { count: "exact", head: true })
      .gt("hold_until", new Date().toISOString()),
  ]);
  const problems = ((lastCheck?.problems ?? []) as { check: string; count: number }[]).filter((p) => p.count > 0);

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
        <Money
          label="Sewa Credit held"
          value={m.creditHeld}
          hint={`${m.creditPeople} ${m.creditPeople === 1 ? "person holds" : "people hold"} credit. A booking paid with it still pays the provider. ${formatLKR(m.creditFromReferrals)} from invites, ${formatLKR(m.creditFromRefunds)} from refunds, ${formatLKR(m.creditFromConsole)} from the console, ${formatLKR(m.creditSpent)} used so far.`}
        />
      </div>

      <SectionTitle>So Far</SectionTitle>
      <div className="grid grid-cols-2 gap-[9px] sm:grid-cols-4">
        <Money label="Collected" value={m.collected} />
        <Money label="PayHere fees (est.)" value={m.gatewayFees} />
        <Money label="Payouts paid" value={m.payoutsPaid} />
        <Money label="Profit moved" value={m.profitMoved} />
      </div>


      <Card className="mt-9 p-[15px]">
        <CardHeading
          sub={
            lastCheck
              ? `Every night at 2 AM Sri Lanka time. Last run ${formatDay(lastCheck.ran_at as string)}, ${new Date(lastCheck.ran_at as string).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" })}.`
              : "Every night at 2 AM Sri Lanka time. It has not run yet."
          }
        >
          Nightly Money Check
        </CardHeading>
        {lastCheck ? (
          problems.length ? (
            <ul className="mt-4 flex flex-col gap-[7px]">
              {problems.map((p) => {
                const c = MONEY_CHECKS[p.check] ?? { label: p.check };
                const row = "flex min-h-11 items-center gap-2.5 rounded-xl bg-warning-bg px-3.5 py-2.5 text-sm text-warning";
                const inner = (
                  <>
                    <Icon name="warning" className="flex-none text-[17px]" />
                    <span className="min-w-0 flex-1 font-bold">{c.label}</span>
                    <b className="tabular-nums">{p.count}</b>
                    {c.href ? <Icon name="chevron_right" className="flex-none text-[15px]" /> : null}
                  </>
                );
                return (
                  <li key={p.check}>
                    {c.href ? (
                      <Link href={c.href} className={`${row} hover:opacity-90`}>{inner}</Link>
                    ) : (
                      <div className={row}>{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-success-bg px-3.5 py-2.5 text-sm font-bold text-success">
              <Icon name="verified" className="text-[17px]" /> Nothing wrong found.
            </p>
          )
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <form action={runMoneyCheckNow}>
            <Button size="sm" variant="secondary" type="submit" className={rowButton}>
              <Icon name="autorenew" /> Run Check Now
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            {onHold
              ? `${onHold} ${onHold === 1 ? "seller has" : "sellers have"} new bank details in the 48-hour wait. No payout goes to them until it ends.`
              : "No bank details are in the 48-hour wait."}
          </p>
        </div>
      </Card>

      <Card className="mt-3 p-[15px]">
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
            <input name="amount" inputMode="decimal" required placeholder="Amount (LKR)" className={`${field} w-full sm:w-40`} />
          </Labelled>
          <Labelled label="Bank Reference">
            <input name="bank_reference" placeholder="Bank reference" className={`${field} w-full sm:w-48`} />
          </Labelled>
          <Labelled label="Note" className="min-w-48 flex-1">
            <input name="note" placeholder="Note (optional)" className={`${field} w-full`} />
          </Labelled>
          <Button
            size="sm"
            type="submit"
            className={rowButton}
            confirm={{
              level: 3,
              word: "MOVE",
              title: "Record This Profit Transfer?",
              body: "Only record money you have already moved from the Half Motion account to your own. It lowers Profit Ready to Move straight away.",
              sureBody: "Check the amount and bank reference against your bank app. A wrong record makes every money number in the console wrong.",
              confirmLabel: "Record Transfer",
            }}
          >
            Record
          </Button>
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
