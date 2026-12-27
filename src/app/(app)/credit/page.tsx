import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { StateNote } from "@/components/ui/state-artwork";
import { formatLKR } from "@/lib/pricing";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";

type Entry = {
  id: string;
  amount: number;
  kind: "referral" | "refund" | "spend" | "admin";
  note: string | null;
  created_at: string;
  booking: { service: { title: string } | null } | null;
};

/** Sewa Credit: the balance, what added or used it, and how it works. */
export default async function CreditPage() {
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  const c = t.credit;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const [{ data: bal }, { data: rows }, { data: rules }] = await Promise.all([
    supabase.rpc("my_credit"),
    supabase
      .from("credit_entries")
      .select("id, amount, kind, note, created_at, booking:bookings(service:services(title))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("referral_rules").select("enabled, referrer_amount").eq("id", 1).maybeSingle(),
  ]);
  const balance = Number(bal ?? 0);
  const entries = (rows ?? []) as unknown as Entry[];
  const invite = rules as { enabled: boolean; referrer_amount: number } | null;

  const label = (e: Entry) =>
    e.kind === "admin" ? (Number(e.amount) < 0 ? c.kinds.adminRemoved : c.kinds.admin) : c.kinds[e.kind];
  const icon = (e: Entry) =>
    e.kind === "referral" ? "redeem" : e.kind === "refund" ? "currency_exchange" : e.kind === "spend" ? "event" : "wallet";

  return (
    <div className="pb-24">
      <AppHeader title={c.title} subtitle={c.sub} backHref="/account" />
      <div className="mx-auto flex flex-col gap-3 px-5 pt-4 lg:max-w-[720px]">
        <section className="card-texture rounded-[22px] border border-border p-2.5">
          <div className="texture-plate rounded-[16px] px-5 py-6 text-center">
            <p className="text-xs font-extrabold uppercase tracking-[.08em] text-muted-foreground">{c.balanceLabel}</p>
            <p className="rating-num mt-1.5 font-display text-[40px] font-extrabold leading-none tracking-tight tabular-nums">
              {formatLKR(balance)}
            </p>
            <p className="mx-auto mt-3 max-w-[34ch] text-xs leading-relaxed text-muted-foreground">{c.balanceNote}</p>
          </div>
        </section>

        {invite?.enabled ? (
          <Link
            href="/invite"
            className="flex min-h-[64px] items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 hover:bg-hover"
          >
            <span className="grid size-10 flex-none place-items-center rounded-full bg-brand-tint text-brand-tint-foreground">
              <Icon name="redeem" className="text-xl" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-sm font-extrabold">{c.inviteCta}</b>
              <span className="block text-xs text-muted-foreground">
                {fill(c.inviteCtaBody, { amount: formatLKR(Number(invite.referrer_amount)) })}
              </span>
            </span>
            <Icon name="chevron_right" className="flex-none text-[15px] text-muted-foreground" />
          </Link>
        ) : null}

        <section>
          <h2 className="mb-2 mt-2 text-[19px]">{c.historyTitle}</h2>
          {entries.length === 0 ? (
            <StateNote artwork="earnings" className="rounded-xl border border-border">
              <p className="font-extrabold text-foreground">{c.noHistory}</p>
              <p>{c.noHistoryBody}</p>
            </StateNote>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-border bg-surface">
              {entries.map((e) => {
                const plus = Number(e.amount) > 0;
                const service = e.booking?.service?.title ?? null;
                return (
                  <li key={e.id} className="flex min-h-[60px] items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0">
                    <span className="grid size-9 flex-none place-items-center rounded-lg bg-surface-muted">
                      <Icon name={icon(e)} className="text-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-sm font-extrabold leading-snug">{label(e)}</b>
                      <span className="block text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
                        {formatDate(e.created_at, locale)}
                        {service ? ` · ${service}` : e.kind === "admin" && e.note ? ` · ${e.note}` : ""}
                      </span>
                    </span>
                    <span
                      className={`flex-none text-sm font-extrabold tabular-nums ${plus ? "rating-num" : "text-foreground"}`}
                    >
                      {plus ? "+ " : "− "}
                      {formatLKR(Math.abs(Number(e.amount)))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-[17px]">{c.howTitle}</h2>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {c.how.map((line) => (
              <li key={line} className="flex items-start gap-2 text-xs leading-relaxed">
                <Icon name="check_circle" className="mt-px flex-none text-base text-success" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
