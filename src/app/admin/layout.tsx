import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { requireAdmin } from "@/lib/server/guards";
import { adminQueues } from "@/lib/server/admin-queues";
import { AdminShell } from "./admin-shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/home");
  const ctx = await requireAdmin();
  if (!ctx) redirect("/home");

  const [q, { data: me }] = await Promise.all([
    adminQueues(ctx.admin),
    ctx.admin.from("profiles").select("full_name, email").eq("id", ctx.adminId).maybeSingle(),
  ]);

  return (
    <AdminShell
      name={me?.full_name || profile.full_name || "Admin"}
      email={me?.email ?? null}
      counts={{
        refunds: q.refunds + q.disputes,
        nic: q.nic,
        ads: q.ads,
        companies: q.companies,
        reports: q.reports,
      }}
    >
      {children}
    </AdminShell>
  );
}
