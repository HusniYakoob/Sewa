import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { requireAdmin } from "@/lib/server/guards";
import { adminQueues } from "@/lib/server/admin-queues";
import { I18nProvider } from "@/i18n/client";
import { DICTIONARIES } from "@/i18n/dictionaries";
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

  // The console is in English whatever language this device uses, dialogs included.
  return (
    <I18nProvider locale="en" t={DICTIONARIES.en}>
    <AdminShell
      name={me?.full_name || profile.full_name || "Admin"}
      email={me?.email ?? null}
      counts={{
        refunds: q.refunds + q.disputes,
        nic: q.nic,
        ads: q.ads,
        tasks: q.tasks,
        companies: q.companies,
        reports: q.reports,
      }}
    >
      {children}
    </AdminShell>
    </I18nProvider>
  );
}
