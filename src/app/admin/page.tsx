import { StateNote } from "@/components/ui/state-artwork";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { moneyView, nextPayoutDay, formatDay } from "@/lib/server/money";
import { adminQueues } from "@/lib/server/admin-queues";
import { slAddDays, slDayKey, slDayStart } from "@/i18n/format";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { STATUS, bookingRef, nowMs, stuckReason, type WatchedBooking } from "./bookings/shared";
import { DailyBars } from "./home-chart";
import { Notice } from "./ui";
import { canUse, type ConsoleArea } from "@/lib/console-roles";
import { MarqueeText } from "@/components/ui/marquee-text";
import { WeeklyNumbersCard, type WeeklyNumbers } from "./weekly-numbers";

const TZ = "Asia/Colombo";
const DAY_MS = 86_400_000;
const WATCH =
  "id, status, scheduled_at, duration_hours, paid_at, arrived_at, started_at, late_eta_at, request_expires_at";

type TodayJob = { id: string; status: keyof typeof STATUS; scheduled_at: string; service: { title: string } | null };
type Activity = {
  id: string;
  action: string;
  note: string | null;
  created_at: string;
  admin: { full_name: string | null } | null;
};

function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "banned_user" → "Banned user". */
function actionLabel(action: string): string {
  const s = action
    .replace(/_/g, " ")
    .replace(/\bsubcategory\b/g, "service type")
    .replace(/\bnic\b/gi, "NIC");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function ago(iso: string, now: number): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  return formatDay(iso);
}

function time(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("home");
  if (!ctx) redirect("/home");
  const { admin } = ctx;
  const now = nowMs();
  const today = slDayKey(new Date(now));
  const from14 = slDayStart(slAddDays(today, -13));
  const from28 = slDayStart(slAddDays(today, -27));

  const [q, m, me, watch, recent, completed, newPeople, todayJobs, activity, weekly] = await Promise.all([
    adminQueues(admin),
    moneyView(admin),
    admin.from("profiles").select("full_name").eq("id", ctx.adminId).maybeSingle(),
    admin
      .from("bookings")
      .select(WATCH)
      .in("status", ["pending", "accepted", "arrived", "in_progress", "disputed"])
      .lte("scheduled_at", new Date(now + 2 * DAY_MS).toISOString())
      .limit(300),
    admin
      .from("bookings")
      .select("created_at, paid_at, total_charged")
      .gte("created_at", from28.toISOString())
      .limit(5000),
    admin
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed")
      .gte("completed_at", from14.toISOString()),
    admin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", from14.toISOString()),
    admin
      .from("bookings")
      .select("id, status, scheduled_at, service:services(title)", { count: "exact" })
      .gte("scheduled_at", slDayStart(today).toISOString())
      .lt("scheduled_at", slDayStart(slAddDays(today, 1)).toISOString())
      .in("status", ["pending", "accepted", "arrived", "in_progress", "completed", "disputed"])
      .order("scheduled_at")
      .limit(8),
    admin
      .from("audit_logs")
      .select("id, action, note, created_at, admin:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(5),
    admin.rpc("weekly_numbers"),
  ]);
  const week = weekly.error ? null : (weekly.data as WeeklyNumbers | null);

  const stuck = ((watch.data ?? []) as unknown as WatchedBooking[]).filter((b) => stuckReason(b, now) !== null).length;

  // The last 14 Sri Lanka days, and the 14 before them for comparison.
  const rows = (recent.data ?? []) as { created_at: string; paid_at: string | null; total_charged: number | string }[];
  const perDay = new Map<string, number>();
  let before = 0;
  let collected = 0;
  for (const r of rows) {
    const t = new Date(r.created_at).getTime();
    if (t >= from14.getTime()) perDay.set(slDayKey(r.created_at), (perDay.get(slDayKey(r.created_at)) ?? 0) + 1);
    else before += 1;
    if (r.paid_at && new Date(r.paid_at).getTime() >= from14.getTime()) collected += Number(r.total_charged) || 0;
  }
  const days = Array.from({ length: 14 }, (_, i) => {
    const key = slAddDays(today, i - 13);
    const at = slDayStart(key);
    return {
      key,
      label: at.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: TZ }),
      short: i === 13 ? "Today" : at.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ }),
      count: perDay.get(key) ?? 0,
    };
  });
  const total = days.reduce((n, d) => n + d.count, 0);
  const change = total - before;

  const all: { label: string; count: number; href: string; icon: string; note: string; area: ConsoleArea }[] = [
    { label: "Jobs to check", count: stuck, href: "/admin/bookings", icon: "schedule", note: "Past their timers", area: "bookings" },
    { label: "Refunds to send", count: q.refunds, href: "/admin/refunds", icon: "payments", note: "Approved, not sent", area: "refunds" },
    { label: "Disputes", count: q.disputes, href: "/admin/refunds", icon: "flag", note: "Waiting for a decision", area: "disputes" },
    { label: "Ads to review", count: q.ads, href: "/admin/ads", icon: "campaign", note: "New ads waiting", area: "ads" },
    { label: "Tasks to review", count: q.tasks, href: "/admin/tasks", icon: "work", note: "New tasks waiting", area: "tasks" },
    { label: "NIC checks", count: q.nic, href: "/admin/nic", icon: "badge", note: "Sellers to verify", area: "nic" },
    { label: "Help chats", count: q.support, href: "/admin/support", icon: "support_agent", note: "Waiting for Sewa", area: "support" },
    { label: "Reports", count: q.reports, href: "/admin/reports", icon: "flag", note: "From users", area: "reports" },
  ];
  if (q.companies) {
    all.push({ label: "Companies", count: q.companies, href: "/admin/companies", icon: "apartment", note: "To approve", area: "companies" });
  }
  // Only the queues this person's console roles may work on.
  const queues = all.filter((x) => canUse(ctx.roles, x.area));
  const waiting = queues.reduce((n, x) => n + x.count, 0);
  const hour = Number(new Date(now).toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: TZ }));
  const first = (me.data?.full_name ?? "").trim().split(/\s+/)[0];
  const jobs = (todayJobs.data ?? []) as unknown as TodayJob[];
  const log = (activity.data ?? []) as unknown as Activity[];

  return (
    <div>
      <Notice msg={msg} />

      {/* Greeting: where things stand, in one look. */}
      <section className="console-texture overflow-hidden rounded-[22px] p-2.5 sm:p-3.5">
        <div className="texture-plate rounded-2xl p-4 sm:w-fit sm:min-w-[420px] sm:p-6">
        <p className="relative text-[13px] font-bold text-muted-foreground">
          {new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: TZ })}
        </p>
        <h1 className="relative mt-1 text-[28px] leading-[1.1] tracking-tight sm:text-[36px]">
          {greeting(hour)}
          {first ? `, ${first}` : ""}
        </h1>
        <p className="relative mt-3 flex items-center gap-2 text-[15px] font-bold">
          {waiting ? (
            <>
              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-brand px-2 text-[14px] font-extrabold tabular-nums text-brand-foreground">
                {waiting}
              </span>
              {waiting === 1 ? "thing needs you today." : "things need you today."}
            </>
          ) : (
            <>
              <Icon name="check_circle" className="text-[20px] text-success" />
              All clear. Nothing is waiting.
            </>
          )}
        </p>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:max-w-md">
          <div className="texture-plate rounded-2xl px-3.5 py-3">
            <p className="text-[12px] font-bold text-muted-foreground">Jobs today</p>
            <p className="mt-1 text-[24px] font-extrabold leading-none tabular-nums">{todayJobs.count ?? jobs.length}</p>
          </div>
          <div className="texture-plate rounded-2xl px-3.5 py-3">
            <p className="text-[12px] font-bold text-muted-foreground">Next payout</p>
            <p className="mt-1 text-[17px] font-extrabold leading-tight">{formatDay(nextPayoutDay())}</p>
          </div>
        </div>
      </section>

      {/* What is waiting. Each tile opens its queue. */}
      <h2 className="mb-3 mt-9 text-[23px]">Needs You</h2>
      <ul className="grid grid-cols-2 gap-[9px] sm:grid-cols-3">
        {queues.map((x) => (
          <li key={x.label}>
            <Link
              href={x.href}
              className={cn(
                "flex h-full min-h-[128px] flex-col rounded-2xl border p-[13px] tap active:scale-[.98]",
                x.count
                  ? "border-transparent bg-brand-tint text-brand-tint-foreground hover:bg-brand-tint-hover"
                  : "border-border bg-surface hover:bg-formula",
              )}
            >
              <span className="flex items-start justify-between gap-2">
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-xl",
                    x.count ? "bg-brand text-brand-foreground" : "bg-surface-muted",
                  )}
                >
                  <Icon name={x.icon} className="text-[17px]" />
                </span>
                {x.count ? (
                  <span className="font-display text-[30px] leading-none tabular-nums">{x.count}</span>
                ) : (
                  <Icon name="check" className="text-[18px] text-muted-foreground" label="All clear" />
                )}
              </span>
              <span className="mt-auto pt-3 font-extrabold leading-tight">{x.label}</span>
              <span className={cn("mt-0.5 text-xs", x.count ? "opacity-80" : "text-muted-foreground")}>
                {x.count ? x.note : "All clear"}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-9 grid grid-cols-1 gap-3 lg:grid-cols-5">
        {/* Bookings over the last 14 days. */}
        <Card className="p-[15px] sm:p-5 lg:col-span-3">
          <p className="text-[13px] font-bold text-muted-foreground">Bookings made, last 14 days</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-display text-[34px] leading-none tabular-nums">{total}</span>
            <span className="text-[13px] font-bold text-muted-foreground">
              {change === 0
                ? "Same as the 14 days before"
                : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} on the 14 days before`}
            </span>
          </p>
          <div className="mt-6">
            <DailyBars days={days} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-2 gap-y-3 border-t border-border pt-4 sm:grid-cols-3">
            <div>
              <dt className="text-[12px] font-bold text-muted-foreground">Jobs done</dt>
              <dd className="mt-0.5 text-[17px] font-extrabold tabular-nums">{completed.count ?? 0}</dd>
            </div>
            <div>
              <dt className="text-[12px] font-bold text-muted-foreground">New accounts</dt>
              <dd className="mt-0.5 text-[17px] font-extrabold tabular-nums">{newPeople.count ?? 0}</dd>
            </div>
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <dt className="text-[12px] font-bold text-muted-foreground">Paid in</dt>
              <dd className="mt-0.5 truncate text-[17px] font-extrabold tabular-nums">{formatLKR(collected)}</dd>
            </div>
          </dl>
        </Card>

        {/* Money at a glance, for the Money role. */}
        {canUse(ctx.roles, "money") ? (
        <Link href="/admin/money" className="group lg:col-span-2">
          <Card className="card-texture flex h-full flex-col p-2.5 group-hover:border-border-strong sm:p-3">
            <div className="texture-plate flex flex-1 flex-col p-[13px] sm:p-4">
            <p className="flex items-center justify-between text-[13px] font-bold text-muted-foreground">
              Money
              <Icon name="chevron_right" className="text-[17px] text-foreground" />
            </p>
            <p className="mt-3 text-[12px] font-bold text-muted-foreground">Profit ready to move</p>
            <p className="mt-0.5 font-display text-[28px] leading-tight tabular-nums">{formatLKR(m.profitReady)}</p>
            <p className="mt-4 text-[12px] font-bold text-muted-foreground">Owed to sellers</p>
            <p className="mt-0.5 text-[19px] font-extrabold tabular-nums">{formatLKR(m.owedToSellers)}</p>
            <p className="mt-4 text-[12px] font-bold text-muted-foreground">Should be in the bank</p>
            <p className="mt-0.5 text-[19px] font-extrabold tabular-nums">{formatLKR(m.inAccount)}</p>
            </div>
          </Card>
        </Link>
        ) : null}
      </div>

      {/* This week against last week. */}
      {week?.this && week.last ? (
        <div className="mt-3">
          <WeeklyNumbersCard data={week} money={canUse(ctx.roles, "money")} />
        </div>
      ) : null}

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Today's jobs. */}
        <Card className="p-[15px] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[19px]">Today</h2>
            <Link href="/admin/bookings" className="inline-flex min-h-11 items-center gap-1 text-[13px] font-extrabold">
              All Bookings <Icon name="chevron_right" className="text-[16px]" />
            </Link>
          </div>
          {jobs.length ? (
            <ul className="mt-1">
              {jobs.map((j) => (
                <li key={j.id}>
                  <Link
                    href={`/admin/bookings/${j.id}`}
                    className="flex min-h-[56px] items-center gap-3 border-b border-border py-2 last:border-b-0 hover:bg-formula"
                  >
                    <span className="w-[62px] flex-none text-[13px] font-extrabold tabular-nums">{time(j.scheduled_at)}</span>
                    <span className="min-w-0 flex-1">
                      <MarqueeText className="text-[14px] font-bold">{j.service?.title ?? "Service"}</MarqueeText>
                      <span className="block text-xs text-muted-foreground">{bookingRef(j.id)}</span>
                    </span>
                    <Badge variant={STATUS[j.status]?.variant ?? "neutral"}>{STATUS[j.status]?.label ?? j.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <StateNote artwork="bookings" size={48} className="mt-3 rounded-xl bg-surface-muted px-4">
              <p>No jobs booked for today.</p>
            </StateNote>
          )}
        </Card>

        {/* What admins did lately. */}
        <Card className="p-[15px] sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[19px]">Latest Admin Actions</h2>
            <Link href="/admin/audit" className="inline-flex min-h-11 items-center gap-1 text-[13px] font-extrabold">
              Full Log <Icon name="chevron_right" className="text-[16px]" />
            </Link>
          </div>
          {log.length ? (
            <ol className="mt-2">
              {log.map((a) => (
                <li key={a.id} className="flex gap-3 py-2">
                  <span aria-hidden className="mt-[7px] h-2 w-2 flex-none rounded-full bg-brand-text" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold">{actionLabel(a.action)}</span>
                    <MarqueeText className="text-xs text-muted-foreground">
                      {[a.admin?.full_name, ago(a.created_at, now), a.note].filter(Boolean).join(" · ")}
                    </MarqueeText>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <StateNote artwork="activity" size={48} className="mt-3 rounded-xl bg-surface-muted px-4">
              <p>No admin actions yet.</p>
            </StateNote>
          )}
        </Card>
      </div>
    </div>
  );
}
