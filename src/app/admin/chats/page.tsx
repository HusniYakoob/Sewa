import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/i18n/format";
import { AdminSearch, FilterChips, Notice, PageTitle, RowItem } from "../ui";

type Convo = { id: string; buyer_id: string; seller_id: string; booking_id: string | null; updated_at: string };

/** Search words safe to put in a PostgREST filter (no commas, brackets or wildcards). */
function cleanQuery(q: string | undefined): string {
  return (q ?? "").replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

const NONE = ["00000000-0000-0000-0000-000000000000"];

/**
 * Every chat between a customer and a provider, newest first, so the team
 * can follow up on issues. The list shows only who and when, with counts of
 * reports and warnings; the words open one chat at a time, with a reason
 * that goes in the log.
 */
export default async function AdminChatsPage({
  searchParams,
}: {
  searchParams: Promise<{ msg?: string; q?: string; f?: string }>;
}) {
  const { msg, q, f } = await searchParams;
  const ctx = await requireAdmin("chats");
  if (!ctx) redirect("/home");
  const filter = f === "reported" || f === "warnings" ? f : "all";
  const needle = cleanQuery(q);

  // Chats with a reported message, and chats with a warning, for the chips and badges.
  const { data: reportRows } = await ctx.admin
    .from("reports")
    .select("message_id, status")
    .eq("category", "chat_message")
    .not("message_id", "is", null);
  const reportedMsgIds = ((reportRows ?? []) as { message_id: string; status: string }[]).map((r) => r.message_id);
  const { data: reportedMsgs } = reportedMsgIds.length
    ? await ctx.admin.from("messages").select("id, conversation_id").in("id", reportedMsgIds)
    : { data: [] };
  const reportsByConvo = new Map<string, number>();
  for (const m of (reportedMsgs ?? []) as { conversation_id: string }[]) {
    reportsByConvo.set(m.conversation_id, (reportsByConvo.get(m.conversation_id) ?? 0) + 1);
  }
  const { data: warnRows } = await ctx.admin
    .from("messages")
    .select("conversation_id")
    .not("warning", "is", null)
    .limit(2000);
  const warningsByConvo = new Map<string, number>();
  for (const m of (warnRows ?? []) as { conversation_id: string }[]) {
    warningsByConvo.set(m.conversation_id, (warningsByConvo.get(m.conversation_id) ?? 0) + 1);
  }

  let query = ctx.admin.from("conversations").select("id, buyer_id, seller_id, booking_id, updated_at");
  if (needle) {
    const terms = [`full_name.ilike.*${needle}*`, `email.ilike.*${needle}*`, `phone.ilike.*${needle}*`];
    const digits = needle.replace(/\s/g, "");
    if (/^0\d{9}$/.test(digits)) terms.push(`phone.ilike.*${digits.slice(1)}*`);
    const { data: people } = await ctx.admin.from("profiles").select("id").or(terms.join(",")).limit(50);
    const userIds = ((people ?? []) as { id: string }[]).map((p) => p.id);
    const { data: sellers } = userIds.length
      ? await ctx.admin.from("seller_profiles").select("id").in("user_id", userIds)
      : { data: [] };
    const sellerIds = ((sellers ?? []) as { id: string }[]).map((s) => s.id);
    const ors = [
      userIds.length ? `buyer_id.in.(${userIds.join(",")})` : null,
      sellerIds.length ? `seller_id.in.(${sellerIds.join(",")})` : null,
    ].filter(Boolean);
    query = ors.length ? query.or(ors.join(",")) : query.in("id", NONE);
  }
  if (filter === "reported") query = query.in("id", reportsByConvo.size ? [...reportsByConvo.keys()] : NONE);
  if (filter === "warnings") query = query.in("id", warningsByConvo.size ? [...warningsByConvo.keys()] : NONE);
  const { data } = await query.order("updated_at", { ascending: false }).limit(60);
  const rows = (data ?? []) as Convo[];

  // Names and message counts for the rows shown.
  const sellerIds = [...new Set(rows.map((c) => c.seller_id))];
  const { data: sellerRows } = sellerIds.length
    ? await ctx.admin.from("seller_profiles").select("id, user_id").in("id", sellerIds)
    : { data: [] };
  const sellerUser = new Map(((sellerRows ?? []) as { id: string; user_id: string }[]).map((s) => [s.id, s.user_id]));
  const userIds = [...new Set([...rows.map((c) => c.buyer_id), ...sellerUser.values()])];
  const { data: names } = userIds.length
    ? await ctx.admin.from("profiles").select("id, full_name").in("id", userIds)
    : { data: [] };
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name]));
  const counts = new Map<string, number>();
  if (rows.length) {
    const { data: msgs } = await ctx.admin
      .from("messages")
      .select("conversation_id")
      .in("conversation_id", rows.map((c) => c.id))
      .limit(5000);
    for (const m of (msgs ?? []) as { conversation_id: string }[]) {
      counts.set(m.conversation_id, (counts.get(m.conversation_id) ?? 0) + 1);
    }
  }

  const link = (next: { f?: string }) => {
    const p = new URLSearchParams();
    const nf = next.f ?? filter;
    if (nf !== "all") p.set("f", nf);
    if (needle) p.set("q", needle);
    const s = p.toString();
    return `/admin/chats${s ? `?${s}` : ""}`;
  };
  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div>
      <PageTitle sub="Every chat between a customer and a provider. Opening one asks for a reason, and it goes in the log.">
        Chats
      </PageTitle>
      <Notice msg={msg} />
      <AdminSearch value={needle} label="Search by name, email or phone" keep={{ f: filter === "all" ? undefined : filter }} />
      <FilterChips
        items={[
          { label: "All", href: link({ f: "all" }), current: filter === "all" },
          { label: "Reported", count: reportsByConvo.size, href: link({ f: "reported" }), current: filter === "reported" },
          { label: "Warnings", count: warningsByConvo.size, href: link({ f: "warnings" }), current: filter === "warnings" },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon="chat" title={needle ? "No Chats Match" : "No Chats Yet"} description="Chats appear here once a booking is accepted." />
      ) : (
        <div className="border-t border-border">
          {rows.map((c) => {
            const buyer = nameOf.get(c.buyer_id) || "Customer";
            const seller = nameOf.get(sellerUser.get(c.seller_id) ?? "") || "Provider";
            const n = counts.get(c.id) ?? 0;
            const reports = reportsByConvo.get(c.id) ?? 0;
            const warnings = warningsByConvo.get(c.id) ?? 0;
            return (
              <RowItem
                key={c.id}
                icon="chat"
                href={`/admin/chats/${c.id}`}
                title={`${buyer} with ${seller}`}
                meta={`${n === 1 ? "1 message" : `${n} messages`} · Last on ${when(c.updated_at)}`}
                end={
                  reports || warnings ? (
                    <span className="flex flex-none flex-col items-end gap-1">
                      {reports ? <Badge variant="danger">{reports === 1 ? "1 Report" : `${reports} Reports`}</Badge> : null}
                      {warnings ? <Badge variant="warning">{warnings === 1 ? "1 Warning" : `${warnings} Warnings`}</Badge> : null}
                    </span>
                  ) : null
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
