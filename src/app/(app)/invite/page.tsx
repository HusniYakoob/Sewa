import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import { Notice } from "@/app/(app)/booking/[id]/booking-ui";
import { formatLKR } from "@/lib/pricing";
import { nowMs } from "@/lib/clock";
import { REF_COOKIE, cleanCode, inviteLink } from "@/lib/referral";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { HaveCodeForm, InviteShare } from "./invite-share";

type Rules = {
  enabled: boolean;
  referrer_amount: number;
  friend_amount: number;
  min_cash: number;
  yearly_cap: number;
  window_days: number;
};
type Invite = { id: string; friend_name: string; status: keyof Statuses; created_at: string };
type Statuses = { waiting: string; rewarded: string; not_eligible: string; expired: string };
type Joined = { status: keyof Statuses; expires_at: string; amount: number | null; referrer: string } | null;

const BADGE: Record<keyof Statuses, string> = {
  waiting: "bg-warning-bg text-warning",
  rewarded: "bg-brand-tint text-brand-tint-foreground",
  not_eligible: "bg-surface-muted text-muted-foreground",
  expired: "bg-surface-muted text-muted-foreground",
};

/** Invite Friends: the person's code, how it works, and who joined with it. */
export default async function InvitePage() {
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const c = t.credit;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: rulesRow } = await supabase
    .from("referral_rules")
    .select("enabled, referrer_amount, friend_amount, min_cash, yearly_cap, window_days")
    .eq("id", 1)
    .maybeSingle();
  const rules = rulesRow as Rules | null;
  if (!rules?.enabled) {
    return (
      <div className="pb-24">
        <AppHeader title={c.inviteTitle} subtitle={c.inviteSub} backHref="/account" />
        <div className="mx-auto px-5 pt-4 lg:max-w-[720px]">
          <Notice icon="info">{c.invitesOff}</Notice>
        </div>
      </div>
    );
  }

  const [{ data: code }, { data: invites }, { data: joined }, { data: me }, { count: paidCount }] = await Promise.all([
    supabase.rpc("my_referral_code"),
    supabase.rpc("my_referrals"),
    supabase.rpc("my_invite"),
    supabase.from("profiles").select("created_at").eq("id", user.id).maybeSingle(),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("buyer_id", user.id)
      .not("paid_at", "is", null),
  ]);
  const myCode = String(code ?? "");
  const list = (invites ?? []) as Invite[];
  const mine = joined as Joined;
  const createdAt = (me as { created_at: string } | null)?.created_at;
  const canAddCode =
    !mine && (paidCount ?? 0) === 0 && createdAt !== undefined && nowMs() - new Date(createdAt).getTime() < 30 * 86_400_000;
  const kept = cleanCode((await cookies()).get(REF_COOKIE)?.value ?? "") ?? "";
  const money = (n: number) => formatLKR(Number(n));
  const vars = {
    min: money(rules.min_cash),
    cap: String(rules.yearly_cap),
    days: String(rules.window_days),
  };

  return (
    <div className="pb-24">
      <AppHeader title={c.inviteTitle} subtitle={c.inviteSub} backHref="/account" />
      <div className="mx-auto flex flex-col gap-3 px-5 pt-4 lg:max-w-[720px]">
        <section className="card-texture rounded-[22px] border border-border p-2.5">
          <div className="texture-plate flex flex-col gap-4 rounded-[16px] px-5 py-6">
            <div className="text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand-tint text-brand-tint-foreground">
                <Icon name="redeem" className="text-2xl" />
              </span>
              <h2 className="mt-3 text-[24px] leading-tight">
                {fill(c.heroTitle, { friend: money(rules.friend_amount), you: money(rules.referrer_amount) })}
              </h2>
              <p className="mx-auto mt-2 max-w-[38ch] text-xs leading-relaxed text-muted-foreground">
                {fill(c.heroBody, vars)}
              </p>
            </div>
            {myCode ? <InviteShare code={myCode} link={inviteLink(myCode)} /> : null}
          </div>
        </section>

        {mine ? (
          <Notice tone={mine.status === "rewarded" ? "success" : "neutral"} icon="redeem">
            {mine.status === "rewarded"
              ? fill(c.joinedDone, { name: mine.referrer })
              : mine.status === "waiting"
                ? fill(c.joinedWith, {
                    name: mine.referrer,
                    min: vars.min,
                    date: formatDate(mine.expires_at, locale, { day: "numeric", month: "short", year: "numeric" }),
                  })
                : c.joinedOver}
          </Notice>
        ) : null}

        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-[17px]">{c.stepsTitle}</h2>
          <ol className="mt-3 flex flex-col gap-3">
            {c.steps.map((line, i) => (
              <li key={line} className="flex items-start gap-3 text-sm leading-relaxed">
                <span className="grid size-7 flex-none place-items-center rounded-full bg-brand text-[13px] font-extrabold text-brand-foreground">
                  {i + 1}
                </span>
                <span className="pt-0.5">{fill(line, vars)}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="mb-2 mt-2 text-[19px]">{c.invitesTitle}</h2>
          {list.length === 0 ? (
            <StateNote artwork="providers" className="rounded-xl border border-border">
              <p className="font-extrabold text-foreground">{c.noInvites}</p>
              <p>{c.noInvitesBody}</p>
            </StateNote>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-surface">
              {list.map((r) => (
                <li key={r.id} className="flex min-h-[60px] items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0">
                  <span className="grid size-9 flex-none place-items-center rounded-full bg-surface-muted text-sm font-extrabold">
                    {(r.friend_name || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm font-extrabold">{r.friend_name || t.booking.detail.customer}</b>
                    <span className="block text-[11px] text-muted-foreground">
                      {fill(c.joinedOn, { date: formatDate(r.created_at, locale) })}
                    </span>
                  </span>
                  <span className={`flex-none rounded-full px-2.5 py-1 text-[11px] font-extrabold ${BADGE[r.status]}`}>
                    {c.inviteStatus[r.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {canAddCode ? (
          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-[17px]">{c.haveCode}</h2>
            <p className="mb-3 mt-1 text-xs leading-relaxed text-muted-foreground">{c.haveCodeBody}</p>
            <HaveCodeForm initial={kept} />
          </section>
        ) : null}

        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-[17px]">{c.rulesTitle}</h2>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {c.rules.map((line) => (
              <li key={line} className="flex items-start gap-2 text-xs leading-relaxed">
                <Icon name="check_circle" className="mt-px flex-none text-base text-success" />
                <span>{fill(line, vars)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
