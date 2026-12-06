import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { EmptyState } from "@/components/ui/empty-state";
import { ADMIN_HOME, PageTitle, SectionTitle, Table, td, th } from "../ui";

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
      <PageTitle back={ADMIN_HOME}>Reports and Audit Log</PageTitle>
      <SectionTitle first>Open Reports</SectionTitle>
      {(reports ?? []).length === 0 ? (
        <EmptyState icon="flag" title="No open reports" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>When</th>
              <th className={th}>Report</th>
              <th className={th}>Booking</th>
            </tr>
          </thead>
          <tbody>
            {(reports ?? []).map((r) => (
              <tr key={r.id}>
                <td className={`${td} whitespace-nowrap`}>{when(r.created_at)}</td>
                <td className={td}>
                  <p className="font-bold">
                    {r.subject} <span className="font-semibold text-muted-foreground">({r.category})</span>
                  </p>
                  {r.details ? <p className="mt-1 max-w-xl whitespace-pre-wrap">{r.details}</p> : null}
                </td>
                <td className={`${td} whitespace-nowrap tabular-nums`}>
                  {r.booking_id ? String(r.booking_id).slice(0, 8).toUpperCase() : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <SectionTitle>Audit Log</SectionTitle>
      <Table>
        <thead>
          <tr>
            <th className={th}>When</th>
            <th className={th}>Actor</th>
            <th className={th}>Action</th>
            <th className={th}>Record</th>
            <th className={th}>Note</th>
          </tr>
        </thead>
        <tbody>
          {(logs ?? []).map((l) => (
            <tr key={l.id}>
              <td className={`${td} whitespace-nowrap`}>{when(l.created_at)}</td>
              <td className={`${td} font-bold`}>
                {(l.admin as unknown as { full_name: string } | null)?.full_name ?? "System"}
              </td>
              <td className={`${td} first-letter:uppercase`}>{l.action.replace(/_/g, " ")}</td>
              <td className={`${td} tabular-nums text-muted-foreground`}>
                {l.entity_id ? String(l.entity_id).slice(0, 8) : ""}
              </td>
              <td className={`${td} text-muted-foreground`}>{l.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
