import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay, isPayoutDay, nextPayoutDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR, MIN_PAYOUT } from "@/lib/pricing";
import { createPayoutRun, verifyPayoutAccount } from "../actions";
import { nameMatch, type NameMatch } from "@/lib/banks/name-match";
import {
  CardHeading,
  Metric,
  Notice,
  PageTitle,
  RowItem,
  SectionTitle,
  Table,
  rowButton,
  td,
  th,
} from "../ui";

type Balance = { seller_id: string; held: number; available: number };
type Account = {
  seller_id: string;
  account_name: string;
  account_number: string;
  bank_name: string;
  branch: string | null;
  bank_code: string | null;
  branch_code: string | null;
  verified_at: string | null;
};

const MATCH: Record<NameMatch, { label: string; variant: "success" | "warning" | "danger" | "neutral" }> = {
  match: { label: "Same Name", variant: "success" },
  close: { label: "Initials Fit", variant: "success" },
  different: { label: "Looks Different", variant: "danger" },
  unknown: { label: "Check by Eye", variant: "neutral" },
};

export default async function AdminPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("payouts");
  if (!ctx) redirect("/home");
  const { admin } = ctx;

  const [{ data: balData }, { data: accData }, { data: sellerData }, { data: nicData }, { data: runs }] =
    await Promise.all([
      admin.rpc("seller_balances"),
      admin.from("seller_payout_accounts").select("*"),
      admin.from("seller_profiles").select("id, user_id, nic_verified, suspended, profile:profiles(full_name)"),
      admin.from("nic_verifications").select("user_id, full_name").eq("status", "approved"),
      admin
        .from("payout_runs")
        .select("id, run_date, status, payout_count, total_amount, bank_reference")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const balances = new Map(((balData ?? []) as Balance[]).map((b) => [b.seller_id, b]));
  const accounts = new Map(((accData ?? []) as Account[]).map((a) => [a.seller_id, a]));
  const nicName = new Map(((nicData ?? []) as { user_id: string; full_name: string }[]).map((n) => [n.user_id, n.full_name]));
  const sellers = (sellerData ?? []) as unknown as {
    id: string;
    user_id: string;
    nic_verified: boolean;
    suspended: boolean;
    profile: { full_name: string } | null;
  }[];

  const rows = sellers
    .map((s) => {
      const b = balances.get(s.id);
      const a = accounts.get(s.id);
      const available = Number(b?.available ?? 0);
      let blocker: string | null = null;
      if (!s.nic_verified) blocker = "NIC not verified";
      else if (s.suspended) blocker = "Seller paused";
      else if (!a) blocker = "No bank account";
      else if (!a.verified_at) blocker = "Bank account to check";
      else if (available < MIN_PAYOUT) blocker = `Below ${formatLKR(MIN_PAYOUT)}`;
      return { s, a, available, held: Number(b?.held ?? 0), blocker };
    })
    .filter((r) => r.available > 0 || r.held > 0 || (r.a && !r.a.verified_at));

  const due = rows.filter((r) => !r.blocker);
  const dueTotal = due.reduce((t, r) => t + r.available, 0);
  const toCheck = rows.filter((r) => r.a && !r.a.verified_at);
  const today = isPayoutDay();

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        sub={
          today
            ? "Today is a payout day (Monday and Thursday)."
            : `Payouts go out on Mondays and Thursdays. Next: ${formatDay(nextPayoutDay())}.`
        }
      >
        Payouts
      </PageTitle>

      <Card className="p-[15px]">
        <CardHeading
          sub={
            <>
              Creating a run fixes these amounts, gives you the bank file, and takes them off each
              seller&rsquo;s available balance.
            </>
          }
        >
          Due Now
        </CardHeading>
        <div className="mt-4 grid grid-cols-2 gap-[9px]">
          <Metric label="Sellers due" value={due.length} />
          <Metric label="Total due" value={formatLKR(dueTotal)} />
        </div>
        <form action={createPayoutRun} className="mt-4 flex flex-wrap items-end gap-[9px]">
          <Button
            size="sm"
            type="submit"
            disabled={due.length === 0}
            className={rowButton}
            confirm={{
              level: 3,
              word: "RUN",
              title: `Create a Payout Run for ${formatLKR(dueTotal)}?`,
              body: `${due.length} ${due.length === 1 ? "seller" : "sellers"}. The amounts are fixed and taken off each seller's available balance.`,
              sureBody: "After this, send the bank file and mark the run paid once the bank confirms.",
              confirmLabel: "Create Run",
            }}
          >
            Create Payout Run
          </Button>
        </form>
      </Card>

      {toCheck.length ? (
        <>
          <SectionTitle>Bank Accounts to Check</SectionTitle>
          <p className="-mt-1 mb-3 max-w-2xl text-[13px] text-muted-foreground">
            Payouts go only to an account in the name on the verified NIC. Compare the names, then
            mark the account checked.
          </p>
          <Table>
            <thead>
              <tr>
                <th className={th}>Seller</th>
                <th className={th}>NIC Name</th>
                <th className={th}>Account Name</th>
                <th className={th}>Bank</th>
                <th className={th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {toCheck.map(({ s, a }) => (
                <tr key={s.id}>
                  <td className={`${td} font-bold`}>{s.profile?.full_name || "Seller"}</td>
                  <td className={`${td} font-extrabold`}>{nicName.get(s.user_id) ?? "Not verified"}</td>
                  <td className={`${td} font-extrabold`}>
                    {a?.account_name}
                    {(() => {
                      const m = MATCH[nameMatch(a?.account_name ?? "", nicName.get(s.user_id) ?? "")];
                      return (
                        <Badge variant={m.variant} className="ml-2 align-middle">
                          {m.label}
                        </Badge>
                      );
                    })()}
                  </td>
                  <td className={`${td} text-muted-foreground`}>
                    {a?.bank_name}
                    {a?.branch ? `, ${a.branch}` : ""} · ****{a?.account_number.slice(-4)}
                    <span className="block text-xs">
                      {a?.bank_code ? `Bank ${a.bank_code}` : "No bank code"}
                      {a?.branch_code ? ` · Branch ${a.branch_code}` : a?.bank_code ? " · Branch typed, no code" : ""}
                    </span>
                  </td>
                  <td className={td}>
                    <form action={verifyPayoutAccount}>
                      <input type="hidden" name="seller_id" value={s.id} />
                      <Button
                        size="sm"
                        type="submit"
                        disabled={!s.nic_verified}
                        className="whitespace-nowrap"
                        confirm={{
                          level: 2,
                          title: "Do the Names Match?",
                          body: `NIC name: ${nicName.get(s.user_id) ?? "Not verified"}\nAccount name: ${a?.account_name ?? ""}`,
                          sureBody: "Payouts will go to this account from the next run. Confirm only if the names are the same person.",
                          confirmLabel: "Names Match",
                        }}
                      >
                        Names Match
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      ) : null}

      <SectionTitle>Seller Balances</SectionTitle>
      {rows.length === 0 ? (
        <EmptyState icon="payments" title="No seller balances yet" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Seller</th>
              <th className={`${th} text-right`}>Available</th>
              <th className={`${th} text-right`}>In Hold</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, available, held, blocker }) => (
              <tr key={s.id}>
                <td className={`${td} font-bold`}>{s.profile?.full_name || "Seller"}</td>
                <td className={`${td} whitespace-nowrap text-right font-extrabold tabular-nums`}>
                  {formatLKR(available)}
                </td>
                <td className={`${td} whitespace-nowrap text-right tabular-nums text-muted-foreground`}>
                  {formatLKR(held)}
                </td>
                <td className={td}>
                  {blocker ? <Badge variant="warning">{blocker}</Badge> : <Badge variant="success">Due</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <SectionTitle>Payout Runs</SectionTitle>
      {(runs ?? []).length === 0 ? (
        <EmptyState icon="receipt_long" title="No payout runs yet" />
      ) : (
        <ul className="border-t border-border">
          {(runs ?? []).map((r) => (
            <li key={r.id}>
              <RowItem
                href={`/admin/payouts/${r.id}`}
                icon="account_balance"
                title={formatDay(r.run_date)}
                meta={
                  <>
                    {r.payout_count} payouts · {formatLKR(Number(r.total_amount))}
                    {r.bank_reference ? ` · Ref ${r.bank_reference}` : ""}
                  </>
                }
                end={
                  <Badge variant={r.status === "paid" ? "success" : "warning"}>
                    {r.status === "paid" ? "Paid" : "Open"}
                  </Badge>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
