import { StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { getSellerBalance } from "@/lib/wallet";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatLKR, MIN_PAYOUT } from "@/lib/pricing";
import { nextPayoutDay } from "@/lib/server/money";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate, formatDateTime } from "@/i18n/format";
import { isFuture } from "@/lib/utils";

type Activity = {
  key: string;
  icon: string;
  title: string;
  sub: string;
  amount: string;
  positive: boolean;
  at: number;
  href: string | null;
  badge?: { label: string; variant: "warning" | "info" | "success" | "danger" };
};

const PAYOUT_BADGE: Record<string, "warning" | "info" | "success" | "danger"> = {
  pending: "warning",
  approved: "info",
  processing: "info",
  completed: "success",
  failed: "danger",
};

export default async function EarningsPage() {
  const seller = await getCurrentSellerProfile();
  const supabase = await createClient();
  const t = await getDictionary();
  const e = t.seller.earnings;
  const locale = await getLocale();
  const formatDay = (d: Date) => formatDate(d, locale);
  const sellerId = seller?.id ?? "";

  const { held, available } = await getSellerBalance(supabase, sellerId);
  const { data: account } = await supabase
    .from("seller_payout_accounts")
    .select("bank_name, account_number, verified_at, hold_until")
    .eq("seller_id", sellerId)
    .maybeSingle();
  const hasBank = Boolean(account);
  const payoutNote = !seller?.nic_verified
    ? e.noteVerifyNic
    : !hasBank
      ? e.noteAddBank
      : isFuture(account?.hold_until as string | null)
        ? fill(e.noteHold, { date: formatDateTime(account?.hold_until as string, locale) })
      : !account?.verified_at
        ? e.noteChecking
        : available >= MIN_PAYOUT
          ? fill(e.notePaidOn, { date: formatDay(nextPayoutDay()) })
          : fill(e.noteSchedule, { amount: formatLKR(MIN_PAYOUT) });

  const { data: nextRelease } = await supabase
    .from("wallet_entries")
    .select("available_at")
    .eq("seller_id", sellerId)
    .eq("status", "pending")
    .gt("available_at", new Date().toISOString())
    .order("available_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const releaseLabel = nextRelease?.available_at
    ? formatDate(nextRelease.available_at, locale, { weekday: "short" })
    : null;

  const [{ data: entryRows }, { data: payoutRows }, { data: paidRows }] = await Promise.all([
    supabase
      .from("wallet_entries")
      .select("id, type, amount, created_at, booking_id")
      .eq("seller_id", sellerId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("payouts")
      .select("id, amount, status, requested_at")
      .eq("seller_id", sellerId)
      .order("requested_at", { ascending: false })
      .limit(20),
    supabase.from("payouts").select("amount").eq("seller_id", sellerId).eq("status", "completed"),
  ]);
  const paid = ((paidRows ?? []) as { amount: number }[]).reduce((sum, r) => sum + Number(r.amount), 0);

  const fmtDate = (s: string) => formatDate(s, locale, { day: "numeric", month: "short" });

  const payoutStatus: Record<string, string> = {
    pending: e.payoutPending,
    approved: e.payoutApproved,
    processing: e.payoutProcessing,
    completed: e.payoutCompleted,
    failed: e.payoutFailed,
  };
  const activity: Activity[] = [];
  for (const row of (entryRows ?? []) as {
    id: string;
    type: string;
    amount: number;
    created_at: string;
    booking_id: string | null;
  }[]) {
    const map: Record<string, { icon: string; title: string; pos: boolean }> = {
      earning: { icon: "add_card", title: e.entryEarning, pos: true },
      refund_clawback: { icon: "undo", title: e.entryRefundReversed, pos: false },
      guarantee_reserve: { icon: "shield", title: e.entryAdjustment, pos: false },
      adjustment: { icon: "tune", title: e.entryAdjustment, pos: true },
      payout: { icon: "account_balance", title: e.entryPayout, pos: false },
    };
    const m = map[row.type] ?? map.adjustment;
    activity.push({
      key: `e${row.id}`,
      icon: m.icon,
      title: m.title,
      sub: fmtDate(row.created_at),
      amount: `${m.pos ? "+" : "−"} ${formatLKR(Math.abs(Number(row.amount)))}`,
      positive: m.pos,
      at: new Date(row.created_at).getTime(),
      href: row.type === "earning" && row.booking_id ? `/booking/${row.booking_id}` : null,
    });
  }
  for (const p of (payoutRows ?? []) as {
    id: string;
    amount: number;
    status: string;
    requested_at: string;
  }[]) {
    activity.push({
      key: `p${p.id}`,
      icon: "account_balance",
      title: e.entryPayout,
      badge: { label: payoutStatus[p.status] ?? p.status, variant: PAYOUT_BADGE[p.status] ?? "info" },
      sub: fmtDate(p.requested_at),
      amount: `− ${formatLKR(Number(p.amount))}`,
      positive: false,
      at: new Date(p.requested_at).getTime(),
      href: `/earnings/payouts/${p.id}`,
    });
  }
  activity.sort((a, b) => b.at - a.at);

  const tile = "flex min-w-0 flex-col gap-[3px] rounded-xl p-3 pb-2.5 max-[389px]:p-2 lg:gap-1 lg:p-5";
  const tileIcon = "mb-1.5 flex h-[31px] w-[31px] items-center justify-center rounded-full";

  return (
    <div className="pb-24">
      <AppHeader title={e.title} subtitle={e.subtitle} />

      <div className="px-5 pt-4 lg:pt-8">
        {/* Wallet in colour pairs: available green, held yellow, paid blue */}
        <div className="grid grid-cols-3 gap-[9px] lg:gap-4">
          <div className={`${tile} pair-green`}>
            <span className={`${tileIcon} bg-current/10`}>
              <Icon name="account_balance_wallet" className="text-[17px]" />
            </span>
            <span className="text-[11px] font-extrabold [overflow-wrap:anywhere] lg:text-[13px]">{e.available}</span>
            <b className="break-words text-[16px] font-extrabold leading-tight tracking-tight lg:text-[26px]">
              {formatLKR(available)}
            </b>
            <small className="text-[10px] [overflow-wrap:anywhere]">{e.availableSub}</small>
          </div>
          <div className={`${tile} pair-yellow`}>
            <span className={`${tileIcon} bg-current/10`}>
              <Icon name="schedule" className="text-[17px]" />
            </span>
            <span className="text-[11px] font-extrabold [overflow-wrap:anywhere] lg:text-[13px]">{e.held}</span>
            <b className="break-words text-[16px] font-extrabold leading-tight tracking-tight lg:text-[26px]">
              {formatLKR(held)}
            </b>
            {releaseLabel ? (
              <small className="text-[10px] opacity-80 [overflow-wrap:anywhere]">
                {fill(e.heldNext, { day: releaseLabel })}
              </small>
            ) : null}
          </div>
          <div className={`${tile} pair-blue`}>
            <span className={`${tileIcon} bg-current/10`}>
              <Icon name="check" className="text-[17px]" />
            </span>
            <span className="text-[11px] font-extrabold [overflow-wrap:anywhere] lg:text-[13px]">{e.paid}</span>
            <b className="break-words text-[16px] font-extrabold leading-tight tracking-tight lg:text-[26px]">
              {formatLKR(paid)}
            </b>
            <small className="text-[10px] opacity-80 [overflow-wrap:anywhere]">{e.paidSub}</small>
          </div>
        </div>

        {/* Computer: the payout schedule beside the activity list */}
        <div className="lg:mt-4 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-4">
          {/* Payout schedule and bank account */}
          <section className="mt-3 rounded-xl border border-border bg-surface p-3.5 lg:mt-0 lg:p-5">
            <h3 className="text-[17px]">{e.payoutSchedule}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{payoutNote}</p>
            {hasBank ? (
              <Link
                href="/earnings/bank"
                className="mt-3 flex min-h-[55px] items-center gap-[11px] border-t border-border pt-[11px] hover:bg-formula"
              >
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                  <Icon name="account_balance" className="text-[17px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block font-extrabold leading-snug">
                    {account?.bank_name} ···· {(account?.account_number ?? "").slice(-4)}
                  </b>
                  {account?.verified_at ? (
                    <Badge variant="success" className="mt-1">
                      <Icon name="verified" /> {e.nameMatches}
                    </Badge>
                  ) : null}
                </span>
                <Icon name="chevron_right" className="text-[15px]" />
              </Link>
            ) : (
              <Link
                href={seller?.nic_verified ? "/earnings/bank" : "/verify-nic"}
                className={buttonVariants({ variant: "secondary", className: "mt-3" })}
              >
                <Icon name={seller?.nic_verified ? "account_balance" : "verified_user"} />
                {seller?.nic_verified ? e.addBank : e.verifyNic}
              </Link>
            )}
          </section>

          {/* Activity */}
          <section className="mt-3 rounded-xl border border-border bg-surface p-3.5 lg:mt-0 lg:p-5">
            <h3 className="text-[17px]">{e.activity}</h3>
            {activity.length === 0 ? (
              <StateNote artwork="earnings"><p>{e.empty}</p></StateNote>
            ) : (
              <ul className="mt-2 border-t border-border">
                {activity.map((a) => {
                  const content = (
                    <>
                      <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
                        <Icon name={a.icon} className="text-[17px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block font-extrabold leading-snug">{a.title}</b>
                        <small className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          {a.sub}
                          {a.badge ? <Badge variant={a.badge.variant}>{a.badge.label}</Badge> : null}
                        </small>
                      </span>
                      <span
                        className={`whitespace-nowrap text-right text-[13px] font-extrabold tabular-nums ${a.positive ? "text-success" : "text-foreground"}`}
                      >
                        {a.amount}
                      </span>
                      {a.href ? <Icon name="chevron_right" className="text-[15px]" /> : null}
                    </>
                  );
                  return (
                    <li key={a.key} className="border-b border-border last:border-b-0">
                      {a.href ? (
                        <Link
                          href={a.href}
                          className="flex min-h-[55px] items-center gap-[11px] py-[11px] hover:bg-formula"
                        >
                          {content}
                        </Link>
                      ) : (
                        <div className="flex min-h-[55px] items-center gap-[11px] py-[11px]">{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
