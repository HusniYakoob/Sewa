import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/i18n/format";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { isSupportTopic } from "@/lib/support";
import { FilterChips, Notice, PageTitle, RowItem } from "../ui";
import { nowMs } from "../bookings/shared";

type Ticket = {
  id: string;
  user_id: string;
  booking_id: string | null;
  topic: string;
  queue: "safety" | "money" | "general";
  status: "open" | "waiting" | "solved";
  assigned_to: string | null;
  last_user_message_at: string;
  last_message_at: string;
};

const QUEUE_ORDER = { safety: 0, money: 1, general: 2 } as const;
const QUEUE_LABEL = { safety: "Safety", money: "Money", general: "General" } as const;
const TOPICS = DICTIONARIES.en.support.topics;

/** How long someone has waited, in words: "12 min", "3 h", "2 days". */
function waited(since: string, now: number): string {
  const min = Math.max(0, Math.round((now - new Date(since).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}

/**
 * Help chats from customers and providers. Open chats come first, sorted
 * safety, then money, then the rest, longest wait first. SOS alerts sit
 * above everything until someone closes them.
 */
export default async function SupportInboxPage({ searchParams }: { searchParams: Promise<{ f?: string; msg?: string }> }) {
  const { f, msg } = await searchParams;
  const ctx = await requireAdmin("support");
  if (!ctx) redirect("/home");
  const filter = ["open", "waiting", "solved", "mine", "sos"].includes(f ?? "") ? (f as string) : "open";

  const head = { count: "exact" as const, head: true };
  const [openC, waitingC, solvedC, mineC, { data: alerts }] = await Promise.all([
    ctx.admin.from("support_tickets").select("id", head).eq("status", "open"),
    ctx.admin.from("support_tickets").select("id", head).eq("status", "waiting"),
    ctx.admin.from("support_tickets").select("id", head).eq("status", "solved"),
    ctx.admin.from("support_tickets").select("id", head).eq("assigned_to", ctx.adminId).neq("status", "solved"),
    ctx.admin
      .from("sos_alerts")
      .select("id, ticket_id, user_id, lat, lng, created_at")
      .is("handled_at", null)
      .order("created_at", { ascending: false }),
  ]);

  let query = ctx.admin
    .from("support_tickets")
    .select("id, user_id, booking_id, topic, queue, status, assigned_to, last_user_message_at, last_message_at");
  if (filter === "mine") query = query.eq("assigned_to", ctx.adminId).neq("status", "solved");
  else if (filter === "sos") query = query.in("id", [...new Set((alerts ?? []).map((a) => a.ticket_id).filter(Boolean))].concat(["00000000-0000-0000-0000-000000000000"]));
  else query = query.eq("status", filter);
  const { data } = await query.order("last_user_message_at", { ascending: filter === "solved" ? false : true }).limit(100);
  let rows = (data ?? []) as Ticket[];
  if (filter !== "solved") rows = rows.sort((a, b) => QUEUE_ORDER[a.queue] - QUEUE_ORDER[b.queue]);

  const people = [...new Set([...rows.map((r) => r.user_id), ...rows.map((r) => r.assigned_to).filter(Boolean), ...(alerts ?? []).map((a) => a.user_id)])] as string[];
  const { data: names } = people.length ? await ctx.admin.from("profiles").select("id, full_name").in("id", people) : { data: [] };
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Someone"]));
  const sosTickets = new Set((alerts ?? []).map((a) => a.ticket_id));
  const now = nowMs();
  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short" });

  return (
    <div>
      <PageTitle sub="Help chats from customers and providers. Safety first, then money, then everything else.">Support Inbox</PageTitle>
      <Notice msg={msg} />

      {(alerts ?? []).length ? (
        <section className="mb-6 rounded-xl border border-danger/40 bg-danger-bg p-3.5">
          <h2 className="flex items-center gap-2 text-[17px] text-danger">SOS Alerts</h2>
          <div className="mt-2">
            {(alerts ?? []).map((a) => (
              <RowItem
                key={a.id}
                icon="sos"
                href={a.ticket_id ? `/admin/support/${a.ticket_id}` : undefined}
                title={`${nameOf.get(a.user_id) ?? "Someone"} pressed SOS`}
                meta={`${when(a.created_at)} · ${waited(a.created_at, now)} ago${a.lat != null ? " · Place shared" : ""}`}
              />
            ))}
          </div>
        </section>
      ) : null}

      <FilterChips
        items={[
          { label: "Open", count: openC.count ?? 0, href: "/admin/support", current: filter === "open" },
          { label: "Waiting for Them", count: waitingC.count ?? 0, href: "/admin/support?f=waiting", current: filter === "waiting" },
          { label: "Mine", count: mineC.count ?? 0, href: "/admin/support?f=mine", current: filter === "mine" },
          { label: "Solved", count: solvedC.count ?? 0, href: "/admin/support?f=solved", current: filter === "solved" },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon="support_agent" title={filter === "open" ? "Nothing Waiting" : "No Help Chats Here"} description="New help chats appear here as people send them." />
      ) : (
        <div className="border-t border-border">
          {rows.map((r) => (
            <RowItem
              key={r.id}
              icon={r.queue === "safety" ? "sos" : r.queue === "money" ? "payments" : "support_agent"}
              href={`/admin/support/${r.id}`}
              title={`${nameOf.get(r.user_id) ?? "Someone"} · ${isSupportTopic(r.topic) ? TOPICS[r.topic] : "Something Else"}`}
              meta={[
                r.booking_id ? `Booking SW-${r.booking_id.slice(0, 5).toUpperCase()}` : "No booking",
                r.status === "open" ? `Waiting ${waited(r.last_user_message_at, now)}` : `Last ${when(r.last_message_at)}`,
                r.assigned_to ? `With ${(nameOf.get(r.assigned_to) ?? "").split(" ")[0]}` : "Not taken",
              ].join(" · ")}
              end={
                <span className="flex flex-none flex-col items-end gap-1">
                  {sosTickets.has(r.id) ? <Badge variant="danger">SOS</Badge> : null}
                  <Badge variant={r.queue === "safety" ? "danger" : r.queue === "money" ? "warning" : "neutral"}>{QUEUE_LABEL[r.queue]}</Badge>
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
