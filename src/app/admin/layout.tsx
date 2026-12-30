import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { adminTwoStep, requireAdmin } from "@/lib/server/guards";
import { adminQueues } from "@/lib/server/admin-queues";
import { I18nProvider } from "@/i18n/client";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { AdminShell } from "./admin-shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/home");
  // Two-step sign-in: an authenticator app code, every time the console is opened.
  if ((await adminTwoStep()) !== "done") redirect("/admin-two-step");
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
        support: q.support,
        sos: q.sos,
        chargebacks: q.chargebacks,
        privacy: q.privacy,
        flags: q.flags,
        health: q.health,
      }}
    >
      {children}
    </AdminShell>
    </I18nProvider>
  );
}
