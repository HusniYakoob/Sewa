import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { Labelled, Notice, PageTitle, SectionTitle, Table, field, rowButton, td, th } from "../ui";
import { markFlagChecked } from "./actions";

type Kind = "shared_device" | "refund_pattern" | "pair_cancels";
type Flag = {
  kind: Kind;
  flag_key: string;
  people: string[];
  strength: "high" | "medium";
  detail: Record<string, unknown>;
  last_at: string | null;
};
type Person = { id: string; full_name: string | null; email: string | null; role: string };
type Check = { flag_key: string; kind: Kind; note: string | null; checked_at: string; checker: { full_name: string | null } | null };

const KIND: Record<Kind, { title: string; icon: string; look: string }> = {
  shared_device: {
    title: "Shared Device",
    icon: "smartphone",
    look: "Ask whether they live together or share a phone. A provider booking themselves to raise their rating, or invite credit sent between one person's accounts, is not allowed.",
  },
  refund_pattern: {
    title: "Refund Pattern",
    icon: "currency_exchange",
    look: "Read their problem reports and the photos from those jobs. Many reports with little proof can mean someone is trying to get work for free.",
  },
  pair_cancels: {
    title: "Same Pair Cancels",
    icon: "event_busy",
    look: "Read their chat. Booking and cancelling again and again often means they now pay each other outside Sewa, or are playing with credit or fees.",
  },
};

function n(v: unknown): number {
  return Number(v ?? 0);
}

/** One plain sentence for what the flag found. */
function finding(f: Flag): string {
  const d = f.detail;
  if (f.kind === "shared_device") {
    const parts = [`${f.people.length} accounts signed in on the same device${d.device ? ` (${String(d.device)})` : ""} in the last 180 days.`];
    if (d.booked_each_other) parts.push("They have booked each other.");
    if (d.invited_each_other) parts.push("One invited the other.");
    return parts.join(" ");
  }
  if (f.kind === "refund_pattern") {
    return `${n(d.reports_90_days)} problem reports in 90 days. Refunds on ${n(d.refunded_jobs)} of ${n(d.jobs)} paid jobs.`;
  }
  return `${n(d.cancels)} cancelled bookings between this customer and provider in 90 days: ${n(d.by_customer)} by the customer, ${n(d.by_provider)} by the provider.`;
}

/** Fraud flags: patterns worth a look, each marked checked with what staff found. */
export default async function FraudFlagsPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("flags");
  if (!ctx) redirect("/home");

  const [{ data: flagData }, { data: checkData }] = await Promise.all([
    ctx.admin.rpc("open_fraud_flags"),
    ctx.admin
      .from("fraud_flag_checks")
      .select("flag_key, kind, note, checked_at, checker:profiles!fraud_flag_checks_checked_by_fkey(full_name)")
      .order("checked_at", { ascending: false })
      .limit(20),
  ]);
  const flags = (flagData ?? []) as Flag[];
  const checks = (checkData ?? []) as unknown as Check[];
  const ids = [...new Set(flags.flatMap((f) => f.people))];
  const { data: peopleData } = ids.length
    ? await ctx.admin.from("profiles").select("id, full_name, email, role").in("id", ids)
    : { data: [] };
  const people = new Map(((peopleData ?? []) as Person[]).map((p) => [p.id, p]));

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="Patterns worth a look, worked out from devices, refunds and cancels. A flag is only a reason to check, never proof. Mark each one checked with what you found; it comes back if its numbers grow.">
        Fraud Flags
      </PageTitle>

      <SectionTitle first>To Check</SectionTitle>
      {flags.length === 0 ? (
        <EmptyState icon="verified_user" title="Nothing to check" />
      ) : (
        <div className="flex flex-col gap-3">
          {flags.map((f) => (
            <Card key={f.flag_key} className="p-[15px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="info">
                  <Icon name={KIND[f.kind].icon} className="mr-1 align-[-2px] text-[13px]" />
                  {KIND[f.kind].title}
                </Badge>
                <Badge variant={f.strength === "high" ? "danger" : "warning"}>{f.strength === "high" ? "Strong" : "Worth a Look"}</Badge>
                {f.last_at ? <span className="text-xs text-muted-foreground">Last seen {formatDay(f.last_at)}</span> : null}
              </div>
              <p className="mt-2 text-sm font-bold leading-relaxed">{finding(f)}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {f.people.map((id) => {
                  const p = people.get(id);
                  return (
                    <li key={id}>
                      <Link
                        href={`/admin/users/${id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[13px] font-bold hover:bg-hover"
                      >
                        <Icon name={p?.role === "seller" ? "handyman" : "person"} className="text-[15px]" />
                        {p?.full_name || "Unnamed account"}
                        {p?.email ? <span className="font-semibold text-muted-foreground">{p.email}</span> : null}
                        <Icon name="chevron_right" className="text-[14px] text-muted-foreground" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 rounded-lg bg-surface-muted px-3.5 py-2.5 text-[13px] leading-relaxed text-muted-foreground">
                <b className="text-foreground">What to check.</b> {KIND[f.kind].look}
              </p>
              <form action={markFlagChecked} className="mt-4 flex flex-wrap items-end gap-[9px] border-t border-border pt-4">
                <input type="hidden" name="key" value={f.flag_key} />
                <input type="hidden" name="kind" value={f.kind} />
                <input type="hidden" name="person" value={f.people[0] ?? ""} />
                <Labelled label="What you found" className="sm:min-w-[320px] sm:flex-1">
                  <input
                    name="note"
                    required
                    minLength={3}
                    maxLength={1000}
                    placeholder="For example: brothers sharing one phone, no harm"
                    className={`${field} w-full`}
                  />
                </Labelled>
                <Button
                  size="sm"
                  type="submit"
                  className={rowButton}
                  confirm={{
                    title: "Mark as Checked?",
                    body: "It leaves this list with your note, and comes back if its numbers grow. To act on an account, open it from the names above.",
                    confirmLabel: "Mark Checked",
                  }}
                >
                  Mark Checked
                </Button>
              </form>
            </Card>
          ))}
        </div>
      )}

      {checks.length ? (
        <>
          <SectionTitle>Recently Checked</SectionTitle>
          <Table>
            <thead>
              <tr>
                <th className={th}>Checked</th>
                <th className={th}>Flag</th>
                <th className={th}>By</th>
                <th className={th}>What they found</th>
              </tr>
            </thead>
            <tbody>
              {checks.map((c) => (
                <tr key={c.flag_key}>
                  <td className={`${td} whitespace-nowrap`}>{formatDay(c.checked_at)}</td>
                  <td className={`${td} whitespace-nowrap font-bold`}>{KIND[c.kind]?.title ?? c.kind}</td>
                  <td className={td}>{c.checker?.full_name ?? "Staff"}</td>
                  <td className={`${td} text-muted-foreground`}>{c.note}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      ) : null}
    </div>
  );
}
