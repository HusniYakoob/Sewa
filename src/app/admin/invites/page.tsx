import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { formatLKR } from "@/lib/pricing";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { saveReferralRules } from "../actions";
import { CardHeading, Labelled, Notice, PageTitle, SectionTitle, Table, field, rowButton, td, th } from "../ui";

type Rules = {
  enabled: boolean;
  referrer_amount: number;
  friend_amount: number;
  min_cash: number;
  yearly_cap: number;
  window_days: number;
  updated_at: string;
};
type Ref = {
  id: string;
  status: "waiting" | "rewarded" | "blocked" | "expired";
  blocked_reason: string | null;
  referrer_amount: number;
  friend_amount: number;
  created_at: string;
  expires_at: string;
  decided_at: string | null;
  booking_id: string | null;
  referrer: { id: string; full_name: string | null } | null;
  friend: { id: string; full_name: string | null } | null;
};

const BADGE = { waiting: "warning", rewarded: "success", blocked: "danger", expired: "neutral" } as const;
const INVITE_LABEL = { waiting: "Waiting", rewarded: "Rewarded", blocked: "Not Eligible", expired: "Expired" } as const;
const WHY: Record<string, string> = {
  banned: "One of them is banned",
  own_job: "The friend booked the person who invited them",
  small_job: "First job was under the smallest amount",
  no_phone: "No checked phone number",
  same_phone: "Both accounts use the same phone",
  phone_used: "That phone already earned an invite",
  cap: "The yearly cap was reached",
};

/** Invite Friends: the rules, and every invite with what happened to it. */
export default async function AdminInvitesPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("invites");
  if (!ctx) redirect("/home");
  const [{ data: rulesRow }, { data: refRows }] = await Promise.all([
    ctx.admin.from("referral_rules").select("*").eq("id", 1).maybeSingle(),
    ctx.admin
      .from("referrals")
      .select(
        "id, status, blocked_reason, referrer_amount, friend_amount, created_at, expires_at, decided_at, booking_id, referrer:profiles!referrals_referrer_id_fkey(id, full_name), friend:profiles!referrals_friend_id_fkey(id, full_name)",
      )
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  const r = rulesRow as Rules | null;
  const refs = (refRows ?? []) as unknown as Ref[];
  const count = (s: Ref["status"]) => refs.filter((x) => x.status === s).length;
  const paid = refs
    .filter((x) => x.status === "rewarded")
    .reduce((sum, x) => sum + Number(x.referrer_amount) + Number(x.friend_amount), 0);

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="A person shares a code; when a new customer finishes a first job, both get Sewa Credit after 72 hours.">
        Invites
      </PageTitle>

      <Card className="p-[15px]">
        <CardHeading
          sub={`These are starting amounts, to be set by the owner. Last saved ${r ? formatDay(r.updated_at) : "never"}.`}
        >
          Rules
        </CardHeading>
        <form action={saveReferralRules} className="mt-3 grid grid-cols-1 gap-[9px] sm:grid-cols-3">
          <Labelled label="Invites">
            <select name="enabled" defaultValue={r?.enabled ? "1" : "0"} className={field}>
              <option value="1">On</option>
              <option value="0">Off</option>
            </select>
          </Labelled>
          <Labelled label="Person who invites gets (LKR)">
            <input name="referrer_amount" inputMode="decimal" required defaultValue={Number(r?.referrer_amount ?? 500)} className={field} />
          </Labelled>
          <Labelled label="New friend gets (LKR)">
            <input name="friend_amount" inputMode="decimal" required defaultValue={Number(r?.friend_amount ?? 500)} className={field} />
          </Labelled>
          <Labelled label="Smallest first job paid by card (LKR)">
            <input name="min_cash" inputMode="decimal" required defaultValue={Number(r?.min_cash ?? 2000)} className={field} />
          </Labelled>
          <Labelled label="Rewards per person each year">
            <input name="yearly_cap" type="number" min={1} max={100} required defaultValue={r?.yearly_cap ?? 10} className={field} />
          </Labelled>
          <Labelled label="Days the friend has to book">
            <input name="window_days" type="number" min={7} max={365} required defaultValue={r?.window_days ?? 90} className={field} />
          </Labelled>
          <div className="sm:col-span-3">
            <Button
              size="sm"
              type="submit"
              className={rowButton}
              confirm={{
                title: "Save the Invite Rules?",
                body: "New invites use these amounts at once. Invites already waiting keep the amounts they were made with.",
                confirmLabel: "Save Rules",
              }}
            >
              Save Rules
            </Button>
          </div>
        </form>
      </Card>

      <SectionTitle>Invites</SectionTitle>
      <p className="-mt-1 mb-3 text-[13px] text-muted-foreground">
        {count("waiting")} waiting, {count("rewarded")} rewarded, {count("blocked")} not eligible, {count("expired")} expired.
        {" "}
        {formatLKR(paid)} given as credit.
      </p>
      {refs.length === 0 ? (
        <EmptyState icon="redeem" title="No invites yet" description="When someone joins with a code, it shows here." />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Invited by</th>
              <th className={th}>Friend</th>
              <th className={th}>Joined</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Credit</th>
            </tr>
          </thead>
          <tbody>
            {refs.map((x) => (
              <tr key={x.id}>
                <td className={td}>
                  {x.referrer ? (
                    <Link className="font-bold underline" href={`/admin/users/${x.referrer.id}`}>
                      {x.referrer.full_name || "No name"}
                    </Link>
                  ) : (
                    "Deleted"
                  )}
                </td>
                <td className={td}>
                  {x.friend ? (
                    <Link className="font-bold underline" href={`/admin/users/${x.friend.id}`}>
                      {x.friend.full_name || "No name"}
                    </Link>
                  ) : (
                    "Deleted"
                  )}
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {formatDay(x.created_at)}
                  {x.status === "waiting" ? (
                    <p className="text-[11px] text-muted-foreground">Until {formatDay(x.expires_at)}</p>
                  ) : null}
                </td>
                <td className={td}>
                  <Badge variant={BADGE[x.status]}>{INVITE_LABEL[x.status]}</Badge>
                  {x.blocked_reason ? (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{WHY[x.blocked_reason] ?? x.blocked_reason}</p>
                  ) : null}
                </td>
                <td className={`${td} whitespace-nowrap text-right tabular-nums`}>
                  {formatLKR(Number(x.referrer_amount))} + {formatLKR(Number(x.friend_amount))}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
