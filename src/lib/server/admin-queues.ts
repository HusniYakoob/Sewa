import "server-only";
import type { AdminClient } from "@/lib/server/guards";

/** What is waiting for an admin, one cheap count each. Shared by the console menu and Home. */
export type AdminQueues = {
  refunds: number;
  disputes: number;
  nic: number;
  ads: number;
  tasks: number;
  companies: number;
  reports: number;
  support: number;
  sos: number;
  chargebacks: number;
  privacy: number;
  flags: number;
  health: number;
};

export async function adminQueues(admin: AdminClient): Promise<AdminQueues> {
  const head = { count: "exact" as const, head: true };
  const [refunds, disputes, nic, ads, tasks, companies, reports, support, sos, chargebacks, privacy, flags, health] = await Promise.all([
    admin.from("refunds").select("id", head).in("status", ["approved", "processing"]),
    admin.from("refunds").select("id", head).eq("status", "pending"),
    admin.from("nic_verifications").select("user_id", head).eq("status", "pending"),
    admin.from("services").select("id", head).eq("review_status", "pending").is("deleted_at", null),
    admin.from("tasks").select("id", head).eq("status", "review"),
    admin.from("companies").select("id", head).eq("status", "pending"),
    admin.from("reports").select("id", head).eq("status", "open"),
    admin.from("support_tickets").select("id", head).eq("status", "open"),
    admin.from("sos_alerts").select("id", head).is("handled_at", null),
    admin.from("chargebacks").select("id", head).eq("status", "open"),
    admin.from("privacy_requests").select("id", head).eq("status", "open"),
    admin.rpc("open_fraud_flags", {}, head),
    admin.from("system_alerts").select("alert_key", head).gt("last_sent_at", new Date(Date.now() - 24 * 3600_000).toISOString()),
  ]);
  return {
    refunds: refunds.count ?? 0,
    disputes: disputes.count ?? 0,
    nic: nic.count ?? 0,
    ads: ads.count ?? 0,
    tasks: tasks.count ?? 0,
    companies: companies.count ?? 0,
    reports: reports.count ?? 0,
    support: support.count ?? 0,
    sos: sos.count ?? 0,
    chargebacks: chargebacks.count ?? 0,
    privacy: privacy.count ?? 0,
    flags: flags.count ?? 0,
    health: health.count ?? 0,
  };
}
