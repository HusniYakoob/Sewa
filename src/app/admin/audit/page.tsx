import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { PageTitle, Table, td, th } from "../ui";

/** Every admin action, newest first. Reports from users have their own page. */
export default async function AdminAuditPage() {
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const { data: logs } = await ctx.admin
    .from("audit_logs")
    .select("id, action, entity_type, entity_id, note, created_at, admin:profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(200);
  const when = (d: string) => new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Colombo" });

  return (
    <div>
      <PageTitle sub="Every action taken in the console, newest first.">Audit Log</PageTitle>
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
