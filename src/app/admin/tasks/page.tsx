import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StateNote } from "@/components/ui/state-artwork";
import { formatLKR } from "@/lib/pricing";
import { formatDay } from "@/lib/server/money";
import type { TaskStatus } from "@/lib/tasks";
import { cn } from "@/lib/utils";
import { AdminSearch, FilterChips, Notice, PageTitle } from "../ui";
import { TASK_STATES } from "./state";

type Row = {
  id: string;
  title: string;
  status: TaskStatus;
  area_name: string;
  budget: number | null;
  budget_unit: string;
  created_at: string;
  submitted_at: string | null;
  category: { name: string } | null;
  buyer: { full_name: string | null } | null;
  offers: { status: string; low_price: boolean }[];
};

const SELECT =
  "id, title, status, area_name, budget, budget_unit, created_at, submitted_at, category:categories(name), buyer:profiles!tasks_buyer_id_fkey(full_name), offers:task_offers!task_offers_task_id_fkey(status, low_price)";

const VIEWS = [
  ["waiting", "Waiting", "/admin/tasks"],
  ["open", "Open", "/admin/tasks?view=open"],
  ["all", "All Tasks", "/admin/tasks?view=all"],
] as const;

const FILTERS: { key: TaskStatus | "any"; label: string }[] = [
  { key: "any", label: "Any State" },
  { key: "assigned", label: "Booked" },
  { key: "changes", label: "Changes Needed" },
  { key: "closed", label: "Closed" },
  { key: "expired", label: "Expired" },
  { key: "removed", label: "Removed" },
];

/**
 * Console: tasks. Waiting holds every task to check before it goes public,
 * oldest first; Open lists the tasks taking offers; All finds any task.
 */
export default async function AdminTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string; state?: string; msg?: string }>;
}) {
  const { view: v, q: rawQ, state: rawState, msg } = await searchParams;
  const ctx = await requireAdmin("tasks");
  if (!ctx) redirect("/home");
  const view = v === "open" || v === "all" ? v : "waiting";
  const q = (rawQ ?? "").trim().slice(0, 80).replace(/[,()*%]/g, " ").trim();
  const stateKey = FILTERS.some((f) => f.key === rawState) ? (rawState as TaskStatus | "any") : "any";

  const [{ count: waiting }, { count: open }] = await Promise.all([
    ctx.admin.from("tasks").select("id", { count: "exact", head: true }).eq("status", "review"),
    ctx.admin.from("tasks").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);

  let query = ctx.admin.from("tasks").select(SELECT);
  if (view === "waiting") query = query.eq("status", "review").order("submitted_at", { ascending: true });
  else if (view === "open") query = query.eq("status", "open").order("opened_at", { ascending: false });
  else {
    if (stateKey !== "any") query = query.eq("status", stateKey);
    if (q) {
      const { data: people } = await ctx.admin.from("profiles").select("id").ilike("full_name", `*${q}*`).limit(50);
      const ids = ((people ?? []) as { id: string }[]).map((p) => p.id);
      query = query.or(
        [`title.ilike.*${q}*`, `area_name.ilike.*${q}*`, ids.length ? `buyer_id.in.(${ids.join(",")})` : null].filter(Boolean).join(","),
      );
    }
    query = query.order("created_at", { ascending: false });
  }
  const { data } = await query.limit(60);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Check each task before providers can see it, and manage tasks taking offers.">Tasks</PageTitle>

      <nav aria-label="Task lists" className="mb-5 flex flex-wrap gap-2">
        {VIEWS.map(([key, label, href]) => {
          const count = key === "waiting" ? (waiting ?? 0) : key === "open" ? (open ?? 0) : null;
          return (
            <Link
              key={key}
              href={href}
              aria-current={view === key ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-extrabold",
                view === key ? "bg-control text-control-foreground" : "bg-surface-muted hover:bg-hover",
              )}
            >
              {label}
              {count !== null ? (
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] tabular-nums", view === key ? "bg-control-foreground text-control" : "bg-surface")}>
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {view === "all" ? (
        <>
          <AdminSearch value={q} label="Search by title, area or buyer" keep={{ view: "all", state: stateKey === "any" ? undefined : stateKey }} />
          <FilterChips
            items={FILTERS.map((f) => ({
              label: f.label,
              current: f.key === stateKey,
              href: `/admin/tasks?view=all${f.key === "any" ? "" : `&state=${f.key}`}${q ? `&q=${encodeURIComponent(q)}` : ""}`,
            }))}
          />
        </>
      ) : null}

      {rows.length === 0 ? (
        <Card className="p-[15px]">
          <StateNote artwork="bookings" size={44}>
            <p>{view === "waiting" ? "Nothing waiting. Every task has been checked." : "No tasks found."}</p>
          </StateNote>
        </Card>
      ) : (
        <ul className="flex flex-col gap-[9px]">
          {rows.map((r) => {
            const state = TASK_STATES[r.status];
            const live = (r.offers ?? []).filter((o) => o.status === "active" || o.status === "accepted").length;
            const low = (r.offers ?? []).some((o) => o.status === "active" && o.low_price);
            return (
              <li key={r.id}>
                <Link
                  href={`/admin/tasks/${r.id}`}
                  className="block rounded-xl border border-border bg-surface p-[13px] hover:bg-formula focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={state.variant}>{state.label}</Badge>
                    {low ? <Badge variant="warning">Low Price Offer</Badge> : null}
                  </span>
                  <span className="mt-2 block break-words text-[15px] font-extrabold">{r.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {[
                      r.category?.name,
                      r.area_name,
                      r.buyer?.full_name,
                      r.budget ? `${formatLKR(Number(r.budget))}${r.budget_unit === "hour" ? " an hour" : ""}` : null,
                      formatDay(r.submitted_at ?? r.created_at),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {r.status !== "review" && r.status !== "changes" ? (
                    <span className="mt-1.5 block text-xs font-bold">{live === 1 ? "1 offer" : `${live} offers`}</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
