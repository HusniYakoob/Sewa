import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { adminTwoStep, requireAdmin } from "@/lib/server/guards";
import { adminQueues } from "@/lib/server/admin-queues";
import { I18nProvider } from "@/i18n/client";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { AdminShell } from "./admin-shell";
import { canUse, type ConsoleArea } from "@/lib/console-roles";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/home");
  // Two-step sign-in: an authenticator app code, every time the console is opened.
  if ((await adminTwoStep()) !== "done") redirect("/admin-two-step");
  const ctx = await requireAdmin("home");
  if (!ctx) redirect("/home");

  const [q, { data: me }] = await Promise.all([
    adminQueues(ctx.admin),
    ctx.admin.from("profiles").select("full_name, email").eq("id", ctx.adminId).maybeSingle(),
  ]);

  // Counts only for the sections this person's roles may open.
  const may = (area: ConsoleArea, n: number) => (canUse(ctx.roles, area) ? n : 0);

  // The console is in English whatever language this device uses, dialogs included.
  return (
    <I18nProvider locale="en" t={DICTIONARIES.en}>
    <AdminShell
      name={me?.full_name || profile.full_name || "Admin"}
      email={me?.email ?? null}
      roles={ctx.roles}
      counts={{
        refunds: may("refunds", q.refunds) + may("disputes", q.disputes),
        nic: may("nic", q.nic),
        ads: may("ads", q.ads),
        tasks: may("tasks", q.tasks),
        companies: may("companies", q.companies),
        reports: may("reports", q.reports),
        support: may("support", q.support),
        sos: may("support", q.sos),
        chargebacks: may("chargebacks", q.chargebacks),
        privacy: may("privacy", q.privacy),
        flags: may("flags", q.flags),
        health: may("health", q.health),
      }}
    >
      {children}
    </AdminShell>
    </I18nProvider>
  );
}
