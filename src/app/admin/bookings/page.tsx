import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { formatDateTime } from "@/i18n/format";
import { cn } from "@/lib/utils";
import type { BookingStatus } from "@/lib/supabase/types";
import { ADMIN_HOME, Notice, PageTitle, RowItem, SectionTitle, field, rowButton } from "../ui";
import { STATUS, bookingRef, nowMs, stuckReason, type WatchedBooking } from "./shared";

const FILTERS = {
  all: { label: "All", statuses: null },
  upcoming: { label: "Upcoming", statuses: ["pending", "accepted"] },
  active: { label: "On the Job", statuses: ["arrived", "in_progress"] },
  disputed: { label: "Disputed", statuses: ["disputed"] },
  ended: { label: "Ended", statuses: ["completed", "cancelled", "declined"] },
} as const;
type Filter = keyof typeof FILTERS;

type Row = WatchedBooking & {
  id: string;
  buyer_id: string;
  seller_id: string;
  total_charged: number | string;
  service: { title: string } | null;
};

const SELECT =
  "id, status, scheduled_at, duration_hours, paid_at, arrived_at, started_at, late_eta_at, request_expires_at, buyer_id, seller_id, total_charged, service:services(title)";

/** Search words safe to put in a PostgREST filter (no commas, brackets or wildcards). */
function cleanQuery(q: string | undefined): string {
  return (q ?? "").replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; q?: string; f?: string }>;
}) {
  const { msg, q, f } = await searchParams;
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const filter: Filter = f && f in FILTERS ? (f as Filter) : "all";
  const needle = cleanQuery(q);
  const now = nowMs();

  // Needs a look: every booking a timer should already have moved on.
  const { data: watchData } = await ctx.admin
    .from("bookings")
    .select(SELECT)
    .in("status", ["pending", "accepted", "arrived", "in_progress", "disputed"])
    .lte("scheduled_at", new Date(now + 2 * 86_400_000).toISOString())
    .order("scheduled_at")
    .limit(300);
  const stuck = ((watchData ?? []) as unknown as Row[])
    .map((b) => ({ b, why: stuckReason(b, now) }))
    .filter((x): x is { b: Row; why: string } => x.why !== null);

  // The list: a search by reference or by person, else the latest bookings.
  let query = ctx.admin.from("bookings").select(SELECT);
  let searched = false;
  if (needle) {
    searched = true;
    const ref = needle.toLowerCase().replace(/^sw-?/, "");
    if (/^[0-9a-f]{4,}$/.test(ref) && ref.length <= 36) {
      const { data: ids } = await ctx.admin.rpc("bookings_by_ref", { p_prefix: ref });
      query = query.in("id", ((ids ?? []) as string[]).length ? (ids as string[]) : ["00000000-0000-0000-0000-000000000000"]);
    } else {
      const terms = [`full_name.ilike.*${needle}*`, `email.ilike.*${needle}*`, `phone.ilike.*${needle}*`];
      const digits = needle.replace(/\s/g, "");
      if (/^0\d{9}$/.test(digits)) terms.push(`phone.ilike.*${digits.slice(1)}*`);
      const { data: people } = await ctx.admin.from("profiles").select("id").or(terms.join(",")).limit(50);
      const userIds = ((people ?? []) as { id: string }[]).map((p) => p.id);
      const { data: sellers } = userIds.length
        ? await ctx.admin.from("seller_profiles").select("id").in("user_id", userIds)
        : { data: [] };
      const sellerIds = ((sellers ?? []) as { id: string }[]).map((s) => s.id);
      const ors = [
        userIds.length ? `buyer_id.in.(${userIds.join(",")})` : null,
        sellerIds.length ? `seller_id.in.(${sellerIds.join(",")})` : null,
      ].filter(Boolean);
      query = ors.length ? query.or(ors.join(",")) : query.in("id", ["00000000-0000-0000-0000-000000000000"]);
    }
  }
  const statuses = FILTERS[filter].statuses;
  if (statuses) query = query.in("status", statuses as unknown as BookingStatus[]);
  const { data: listData, error } = await query.order("scheduled_at", { ascending: false }).limit(60);
  const rows = (listData ?? []) as unknown as Row[];

  // Names for everyone shown.
  const all = [...rows, ...stuck.map((x) => x.b)];
  const sellerIds = [...new Set(all.map((b) => b.seller_id))];
  const { data: sellerRows } = sellerIds.length
    ? await ctx.admin.from("seller_profiles").select("id, user_id").in("id", sellerIds)
    : { data: [] };
  const sellerUser = new Map(((sellerRows ?? []) as { id: string; user_id: string }[]).map((s) => [s.id, s.user_id]));
  const userIds = [...new Set([...all.map((b) => b.buyer_id), ...sellerUser.values()])];
  const { data: names } = userIds.length
    ? await ctx.admin.from("profiles").select("id, full_name").in("id", userIds)
    : { data: [] };
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name]));
  const who = (b: Row) =>
    `${nameOf.get(b.buyer_id) || "Customer"} with ${nameOf.get(sellerUser.get(b.seller_id) ?? "") || "Provider"}`;
  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });

  const link = (next: Partial<{ f: string; q: string }>) => {
    const p = new URLSearchParams();
    const nf = next.f ?? filter;
    const nq = next.q ?? needle;
    if (nf !== "all") p.set("f", nf);
    if (nq) p.set("q", nq);
    const s = p.toString();
    return `/admin/bookings${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle
        back={ADMIN_HOME}
        sub="Every booking, with its timeline. Jobs a timer should already have moved on are listed first."
      >
        Bookings
      </PageTitle>

      <SectionTitle first>Needs Attention</SectionTitle>
      {stuck.length === 0 ? (
        <EmptyState icon="task_alt" title="Nothing is stuck" description="The timers are keeping every job moving." />
      ) : (
        <div className="rounded-xl border border-warning-bg bg-surface px-3.5">
          {stuck.map(({ b, why }) => (
            <RowItem
              key={b.id}
              href={`/admin/bookings/${b.id}`}
              icon="warning"
              title={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {bookingRef(b.id)}
                  <span className="text-warning">{why}</span>
                </span>
              }
              meta={`${b.service?.title ?? "Service"} · ${who(b)} · ${when(b.scheduled_at)}`}
            />
          ))}
        </div>
      )}

      <SectionTitle>All Bookings</SectionTitle>
      <form className="mb-3 flex gap-[9px]">
        {filter !== "all" ? <input type="hidden" name="f" value={filter} /> : null}
        <div className="relative flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[17px] text-muted-foreground"
          />
          <input
            name="q"
            defaultValue={needle}
            placeholder="Reference, name, email or phone"
            aria-label="Search by reference, name, email or phone"
            className={`${field} w-full pl-10`}
          />
        </div>
        <Button size="sm" variant="secondary" type="submit" className={rowButton}>
          Search
        </Button>
      </form>
      <ul className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 py-0.5" aria-label="Filter by status">
        {(Object.keys(FILTERS) as Filter[]).map((key) => (
          <li key={key} className="flex-none">
            <Link
              href={link({ f: key })}
              aria-current={filter === key ? "page" : undefined}
              className={cn(
                "inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-extrabold",
                filter === key ? "bg-control text-control-foreground" : "bg-surface-muted hover:bg-hover",
              )}
            >
              {FILTERS[key].label}
            </Link>
          </li>
        ))}
      </ul>

      {error ? (
        <EmptyState icon="error" title="Bookings could not be loaded. Has migration 0020 been run?" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="event_busy"
          title={searched ? "No bookings match" : "No bookings here"}
          description={searched ? "Try the SW reference from the customer's receipt, or a phone number." : undefined}
        />
      ) : (
        <div>
          {rows.map((b) => (
            <RowItem
              key={b.id}
              href={`/admin/bookings/${b.id}`}
              icon="calendar_month"
              title={
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{bookingRef(b.id)}</span>
                  <span className="font-semibold">{b.service?.title ?? "Service"}</span>
                </span>
              }
              meta={`${who(b)} · ${when(b.scheduled_at)}`}
              end={
                <span className="flex flex-none flex-col items-end gap-1">
                  <Badge variant={STATUS[b.status].variant}>{STATUS[b.status].label}</Badge>
                  <span className="text-xs font-extrabold tabular-nums">{formatLKR(Number(b.total_charged))}</span>
                </span>
              }
            />
          ))}
          {rows.length === 60 ? (
            <p className="mt-3 text-xs text-muted-foreground">Showing the latest 60. Search to find an older booking.</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
