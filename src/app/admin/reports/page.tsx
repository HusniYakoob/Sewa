import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/i18n/format";
import { FilterChips, Notice, PageTitle, RowItem } from "../ui";
import { REPORT_KIND, reportTitle } from "./labels";

type Report = {
  id: string;
  reporter_id: string;
  reported_user_id: string | null;
  category: string;
  subject: string;
  status: "open" | "reviewing" | "resolved";
  created_at: string;
};

/** Reports from customers and providers: about a booking, a person or a chat message. Oldest open first. */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ f?: string; msg?: string }> }) {
  const { f, msg } = await searchParams;
  const ctx = await requireAdmin("reports");
  if (!ctx) redirect("/home");
  const filter = f === "reviewing" || f === "resolved" ? f : "open";
  const head = { count: "exact" as const, head: true };
  const [o, r, d, { data }] = await Promise.all([
    ctx.admin.from("reports").select("id", head).eq("status", "open"),
    ctx.admin.from("reports").select("id", head).eq("status", "reviewing"),
    ctx.admin.from("reports").select("id", head).eq("status", "resolved"),
    ctx.admin
      .from("reports")
      .select("id, reporter_id, reported_user_id, category, subject, status, created_at")
      .eq("status", filter)
      .order("created_at", { ascending: filter !== "resolved" })
      .limit(100),
  ]);
  const rows = (data ?? []) as Report[];
  const ids = [...new Set(rows.flatMap((x) => [x.reporter_id, x.reported_user_id]).filter(Boolean))] as string[];
  const { data: names } = ids.length ? await ctx.admin.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Someone"]));
  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div>
      <PageTitle sub="Reports about a booking, a person or a chat message. Close each one with what was done.">Reports</PageTitle>
      <Notice msg={msg} />
      <FilterChips
        items={[
          { label: "Open", count: o.count ?? 0, href: "/admin/reports", current: filter === "open" },
          { label: "Being Looked At", count: r.count ?? 0, href: "/admin/reports?f=reviewing", current: filter === "reviewing" },
          { label: "Closed", count: d.count ?? 0, href: "/admin/reports?f=resolved", current: filter === "resolved" },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon="flag" title={filter === "open" ? "No Open Reports" : "No Reports Here"} />
      ) : (
        <div className="border-t border-border">
          {rows.map((x) => (
            <RowItem
              key={x.id}
              icon={x.category === "chat_message" ? "chat" : x.category === "safety" ? "shield" : "flag"}
              href={`/admin/reports/${x.id}`}
              title={reportTitle(x)}
              meta={`${nameOf.get(x.reporter_id) ?? "Someone"}${x.reported_user_id ? ` about ${nameOf.get(x.reported_user_id) ?? "someone"}` : ""} · ${when(x.created_at)}`}
              end={<Badge variant={x.category === "safety" || x.subject === "threat" ? "danger" : "neutral"}>{REPORT_KIND[x.category] ?? x.category}</Badge>}
            />
          ))}
        </div>
      )}
    </div>
  );
}
