import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { siteUrl } from "@/lib/referral";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Metric, PageTitle, SectionTitle, Table, td, th } from "../ui";
import { nowMs } from "../bookings/shared";

type Health = {
  errors_24h: number;
  error_kinds_24h: number;
  emails_waiting: number;
  emails_stuck: number;
  emails_failed_24h: number;
  last_email_sent: string | null;
  failed_jobs_24h: { jobname: string; failures: number; last_message: string | null; last_at: string }[];
  last_cleanup: string | null;
  last_money_check: string | null;
  alerts: { alert_key: string; reason: string; times: number; first_at: string; last_sent_at: string }[];
};
type ErrorGroup = {
  fingerprint: string;
  source: "server" | "client" | "webhook" | "job" | "email";
  path: string | null;
  message: string;
  times: number;
  people: number;
  first_at: string;
  last_at: string;
  stack: string | null;
};

const SOURCE: Record<ErrorGroup["source"], string> = {
  server: "Server",
  client: "Browser",
  webhook: "Payments",
  job: "Job",
  email: "Email or Text",
};

/** "14:05" in Sri Lanka time, with the day when it is not today. */
function when(at: string | null, now: number): string {
  if (!at) return "Never";
  const d = new Date(at);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });
  return now - d.getTime() < 20 * 3600_000 && formatDay(d) === formatDay(new Date(now)) ? `Today ${time}` : `${formatDay(d)} ${time}`;
}

/** Older than the given hours, or never. */
function late(at: string | null, hours: number, now: number): boolean {
  return !at || now - new Date(at).getTime() > hours * 3600_000;
}

/** System Health: errors, stuck emails, failed jobs and the alerts sent about them. */
export default async function SystemHealthPage() {
  const ctx = await requireAdmin("health");
  if (!ctx) redirect("/home");
  const now = nowMs();

  const [{ data: healthData }, { data: groupData }] = await Promise.all([
    ctx.admin.rpc("system_health"),
    ctx.admin.rpc("error_groups", { p_hours: 168 }),
  ]);
  const h = (healthData ?? {}) as Partial<Health>;
  const groups = (groupData ?? []) as ErrorGroup[];
  const jobs = h.failed_jobs_24h ?? [];
  const alerts = h.alerts ?? [];
  const healthUrl = `${siteUrl()}/api/health`;

  const problems = [
    (h.emails_stuck ?? 0) > 0,
    (h.emails_failed_24h ?? 0) > 0,
    jobs.length > 0,
    late(h.last_cleanup ?? null, 26, now),
    late(h.last_money_check ?? null, 26, now),
  ].filter(Boolean).length;

  return (
    <div>
      <PageTitle sub="Errors from the site, the app and payments, emails that are not going out, and scheduled jobs that failed. Admins get an email when something new goes wrong, at most once an hour for each problem.">
        System Health
      </PageTitle>

      <Card className="flex items-center gap-3 p-[15px]">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${problems ? "bg-warning/15 text-warning" : "bg-success/15 text-success"}`}
        >
          <Icon name={problems ? "warning" : "check_circle"} className="text-[22px]" />
        </span>
        <div>
          <p className="text-[15px] font-extrabold">
            {problems ? `${problems} thing${problems === 1 ? "" : "s"} to look at` : "Everything is running"}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {(h.errors_24h ?? 0) === 0
              ? "No errors in the last 24 hours."
              : `${h.errors_24h} error${h.errors_24h === 1 ? "" : "s"} of ${h.error_kinds_24h} kind${h.error_kinds_24h === 1 ? "" : "s"} in the last 24 hours.`}
          </p>
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Metric label="Errors, last 24 hours" value={h.errors_24h ?? 0} hint={`${h.error_kinds_24h ?? 0} different kinds`} />
        <Metric
          label="Emails and texts waiting"
          value={h.emails_waiting ?? 0}
          tone={(h.emails_stuck ?? 0) > 0 ? "warning" : undefined}
          hint={(h.emails_stuck ?? 0) > 0 ? `${h.emails_stuck} waiting over 30 minutes` : `Last sent ${when(h.last_email_sent ?? null, now)}`}
        />
        <Metric
          label="Failed to send, 24 hours"
          value={h.emails_failed_24h ?? 0}
          tone={(h.emails_failed_24h ?? 0) > 0 ? "warning" : undefined}
          hint="Tried 5 times"
        />
        <Metric
          label="Scheduled jobs failed"
          value={jobs.reduce((n, j) => n + Number(j.failures), 0)}
          tone={jobs.length ? "warning" : undefined}
          hint="Last 24 hours"
        />
      </div>

      <SectionTitle>Nightly Jobs</SectionTitle>
      <Table>
        <thead>
          <tr>
            <th className={th}>Job</th>
            <th className={th}>Last run</th>
            <th className={th}>State</th>
          </tr>
        </thead>
        <tbody>
          {[
            { name: "Data cleanup", at: h.last_cleanup ?? null },
            { name: "Money check", at: h.last_money_check ?? null },
          ].map((j) => (
            <tr key={j.name}>
              <td className={`${td} font-bold`}>{j.name}</td>
              <td className={td}>{when(j.at, now)}</td>
              <td className={td}>
                {late(j.at, 26, now) ? <Badge variant="warning">Not run in a day</Badge> : <Badge variant="success">On time</Badge>}
              </td>
            </tr>
          ))}
          {jobs.map((j) => (
            <tr key={j.jobname}>
              <td className={`${td} font-bold`}>{j.jobname}</td>
              <td className={td}>{when(j.last_at, now)}</td>
              <td className={td}>
                <Badge variant="danger">
                  Failed {j.failures} time{Number(j.failures) === 1 ? "" : "s"}
                </Badge>
                {j.last_message ? <p className="mt-1 text-xs text-muted-foreground">{j.last_message}</p> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <SectionTitle>Errors, Last 7 Days</SectionTitle>
      {groups.length === 0 ? (
        <EmptyState icon="check_circle" title="No errors in the last 7 days" />
      ) : (
        <div className="flex flex-col gap-2.5">
          {groups.map((g) => (
            <Card key={g.fingerprint} className="p-[15px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant={g.source === "webhook" ? "danger" : "info"}>{SOURCE[g.source]}</Badge>
                {now - new Date(g.first_at).getTime() < 24 * 3600_000 ? <Badge variant="warning">New</Badge> : null}
                <span className="text-xs text-muted-foreground">
                  {g.times} time{Number(g.times) === 1 ? "" : "s"}
                  {Number(g.people) ? ` · ${g.people} ${Number(g.people) === 1 ? "person" : "people"}` : ""} · last {when(g.last_at, now)}
                </span>
              </div>
              <p className="mt-2 break-words text-sm font-bold leading-relaxed">{g.message}</p>
              {g.path ? <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">{g.path}</p> : null}
              {g.stack ? (
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-bold text-muted-foreground">Show details</summary>
                  <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-surface-muted p-3 text-[11px] leading-relaxed">{g.stack}</pre>
                </details>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <SectionTitle>Alerts Sent</SectionTitle>
      {alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No alerts sent yet.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Last sent</th>
              <th className={th}>What was wrong</th>
              <th className={th}>Times</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.alert_key}>
                <td className={`${td} whitespace-nowrap`}>{when(a.last_sent_at, now)}</td>
                <td className={`${td} text-muted-foreground`}>{a.reason}</td>
                <td className={td}>{a.times}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <SectionTitle>Uptime</SectionTitle>
      <Card className="p-[15px] text-sm leading-relaxed">
        <p>
          The site answers at this address with <b>ok</b> when it and the database are working, and with an error when the database is
          down. Add it to an outside uptime monitor that checks every 5 minutes and emails or texts the owner when it fails. Most
          monitors have a free plan for one address.
        </p>
        <p className="mt-2.5 break-all rounded-lg bg-surface-muted px-3.5 py-2.5 font-mono text-[13px]">{healthUrl}</p>
      </Card>
    </div>
  );
}
