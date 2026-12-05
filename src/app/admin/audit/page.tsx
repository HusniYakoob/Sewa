import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTitle } from "../ui";

/** Every admin action, newest first, plus open reports from users. */
export default async function AdminAuditPage() {
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");
  const [{ data: logs }, { data: reports }] = await Promise.all([
    ctx.admin
      .from("audit_logs")
      .select("id, action, entity_type, entity_id, note, created_at, admin:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(200),
    ctx.admin
      .from("reports")
      .select("id, category, subject, details, created_at, booking_id")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const when = (d: string) => new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Colombo" });

  return (
    <div>
      <PageTitle>Reports and Audit Log</PageTitle>
      <h2 className="mb-2 text-sm font-bold text-muted-foreground">Open Reports</h2>
      {(reports ?? []).length === 0 ? (
        <EmptyState icon="flag" title="No open reports" />
      ) : (
        <ul className="flex flex-col gap-2">
          {(reports ?? []).map((r) => (
            <li key={r.id}>
              <Card className="text-sm">
                <p className="font-semibold">
                  {r.subject} <span className="text-muted-foreground">({r.category})</span>
                </p>
                <p className="text-muted-foreground">
                  {when(r.created_at)}
                  {r.booking_id ? ` · Booking ${String(r.booking_id).slice(0, 8).toUpperCase()}` : ""}
                </p>
                {r.details ? <p className="mt-1 whitespace-pre-wrap">{r.details}</p> : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mb-2 mt-6 text-sm font-bold text-muted-foreground">Audit Log</h2>
      <ul className="flex flex-col gap-1 text-sm">
        {(logs ?? []).map((l) => (
          <li key={l.id} className="flex flex-wrap gap-x-2 border-b border-border py-1.5">
            <span className="text-muted-foreground">{when(l.created_at)}</span>
            <span className="font-semibold">{(l.admin as unknown as { full_name: string } | null)?.full_name ?? "System"}</span>
            <span>{l.action.replace(/_/g, " ")}</span>
            {l.entity_id ? <span className="text-muted-foreground">{String(l.entity_id).slice(0, 8)}</span> : null}
            {l.note ? <span className="text-muted-foreground">· {l.note}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
