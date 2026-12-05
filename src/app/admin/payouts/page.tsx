import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay, isPayoutDay, nextPayoutDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR, MIN_PAYOUT } from "@/lib/pricing";
import { createPayoutRun, verifyPayoutAccount } from "../actions";
import { Notice, PageTitle, TypedConfirm } from "../ui";

type Balance = { seller_id: string; held: number; available: number };
type Account = {
  seller_id: string;
  account_name: string;
  account_number: string;
  bank_name: string;
  branch: string | null;
  verified_at: string | null;
};

export default async function AdminPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string }>;
}) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin();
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

      <Card>
        <p className="font-semibold">
          Due Now: {due.length} sellers, {formatLKR(dueTotal)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Creating a run fixes these amounts, gives you the bank file, and takes them off each
          seller&rsquo;s available balance.
        </p>
        <form action={createPayoutRun} className="mt-3 flex items-center gap-2">
          <TypedConfirm word="RUN" />
          <Button size="sm" type="submit" disabled={due.length === 0}>
            Create Payout Run
          </Button>
        </form>
      </Card>

      {toCheck.length ? (
        <>
          <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Bank Accounts to Check</h2>
          <p className="mb-2 text-sm text-muted-foreground">
            Payouts go only to an account in the name on the verified NIC. Compare the names, then
            mark the account checked.
          </p>
          <ul className="flex flex-col gap-2">
            {toCheck.map(({ s, a }) => (
              <li key={s.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm">
                    <p className="font-semibold">{s.profile?.full_name || "Seller"}</p>
                    <p className="text-muted-foreground">
                      NIC name: <b>{nicName.get(s.user_id) ?? "Not verified"}</b>
                    </p>
                    <p className="text-muted-foreground">
                      Account name: <b>{a?.account_name}</b> · {a?.bank_name}
                      {a?.branch ? `, ${a.branch}` : ""} · ****{a?.account_number.slice(-4)}
                    </p>
                  </div>
                  <form action={verifyPayoutAccount}>
                    <input type="hidden" name="seller_id" value={s.id} />
                    <Button size="sm" type="submit" disabled={!s.nic_verified}>
                      Names Match
                    </Button>
                  </form>
                </Card>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Seller Balances</h2>
      {rows.length === 0 ? (
        <EmptyState icon="payments" title="No seller balances yet" />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map(({ s, available, held, blocker }) => (
            <li key={s.id}>
              <Card className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold">{s.profile?.full_name || "Seller"}</p>
                  <p className="text-muted-foreground">
                    Available {formatLKR(available)} · In hold {formatLKR(held)}
                  </p>
                </div>
                {blocker ? <Badge variant="warning">{blocker}</Badge> : <Badge variant="success">Due</Badge>}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Payout Runs</h2>
      {(runs ?? []).length === 0 ? (
        <EmptyState icon="receipt_long" title="No payout runs yet" />
      ) : (
        <ul className="flex flex-col gap-2">
          {(runs ?? []).map((r) => (
            <li key={r.id}>
              <Link href={`/admin/payouts/${r.id}`}>
                <Card className="flex items-center justify-between gap-3 text-sm hover:border-brand">
                  <div>
                    <p className="font-semibold">{formatDay(r.run_date)}</p>
                    <p className="text-muted-foreground">
                      {r.payout_count} payouts · {formatLKR(Number(r.total_amount))}
                      {r.bank_reference ? ` · Ref ${r.bank_reference}` : ""}
                    </p>
                  </div>
                  <Badge variant={r.status === "paid" ? "success" : "warning"}>
                    {r.status === "paid" ? "Paid" : "Open"}
                  </Badge>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
