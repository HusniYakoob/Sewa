/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { formatDate, formatDateTime, formatTime } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { CHAT_OPEN } from "../../reasons";
import { ReasonPicker } from "../../reason-picker";
import { FilterChips, Notice, PageTitle, SectionTitle } from "../../ui";
import { bookingRef } from "../../bookings/shared";
import { openChat } from "../actions";
import { CHAT_ACCESS_HOURS, REPORT_REASON, WARNING_LABEL, chatOpenedRecently } from "../shared";

type Message = {
  id: string;
  sender_id: string;
  type: "text" | "photo" | "location";
  body: string | null;
  photo_url: string | null;
  location_label: string | null;
  created_at: string;
  unsent_at: string | null;
  warning: string | null;
};

const BACK = { href: "/admin/chats", label: "Chats" };

/**
 * One chat, the way the customer or the provider sees it: the same bubbles,
 * photos and times, with their side on the right. The console also shows
 * what the app hides: the words of unsent messages, who deleted what for
 * themselves, warnings and reports. Opening it needs a reason, kept in the
 * log, and lasts 12 hours for that admin.
 */
export default async function AdminChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ as?: string; msg?: string }>;
}) {
  const { id } = await params;
  const { as: asParam, msg } = await searchParams;
  const ctx = await requireAdmin("chats");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();
  const as = asParam === "seller" ? "seller" : "buyer";

  const { data: convoData } = await ctx.admin
    .from("conversations")
    .select("id, buyer_id, seller_id, booking_id, buyer_last_read_at, seller_last_read_at, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!convoData) notFound();
  const convo = convoData as {
    id: string;
    buyer_id: string;
    seller_id: string;
    booking_id: string | null;
    buyer_last_read_at: string | null;
    seller_last_read_at: string | null;
  };
  const { data: sp } = await ctx.admin.from("seller_profiles").select("user_id").eq("id", convo.seller_id).maybeSingle();
  const sellerUserId = (sp as { user_id: string } | null)?.user_id ?? "";
  const { data: people } = await ctx.admin
    .from("profiles")
    .select("id, full_name, avatar_url")
    .in("id", [convo.buyer_id, sellerUserId].filter(Boolean));
  const person = new Map(
    ((people ?? []) as { id: string; full_name: string | null; avatar_url: string | null }[]).map((p) => [p.id, p]),
  );
  const buyerName = person.get(convo.buyer_id)?.full_name || "Customer";
  const sellerName = person.get(sellerUserId)?.full_name || "Provider";
  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });
  const title = `${buyerName} with ${sellerName}`;

  const { count: messageCount } = await ctx.admin
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", id);

  // Who opened this chat in the console, when and why.
  const { data: logRows } = await ctx.admin
    .from("audit_logs")
    .select("admin_id, note, created_at")
    .eq("action", "opened_chat")
    .eq("entity_id", id)
    .order("created_at", { ascending: false })
    .limit(20);
  const log = (logRows ?? []) as { admin_id: string | null; note: string | null; created_at: string }[];
  const adminIds = [...new Set(log.map((l) => l.admin_id).filter(Boolean))] as string[];
  const { data: adminNames } = adminIds.length
    ? await ctx.admin.from("profiles").select("id, full_name").in("id", adminIds)
    : { data: [] };
  const adminName = new Map(((adminNames ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name]));

  const accessLog = (
    <>
      <SectionTitle>Opened in the Console</SectionTitle>
      {log.length ? (
        <ul className="border-t border-border">
          {log.map((l, i) => (
            <li key={i} className="border-b border-border py-3 text-sm">
              <p className="font-extrabold">{(l.admin_id && adminName.get(l.admin_id)) || "Admin"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {when(l.created_at)}
                {l.note ? ` · ${l.note}` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nobody has opened this chat in the console yet.</p>
      )}
    </>
  );

  // Not opened yet (or over 12 hours ago): ask why first.
  if (!(await chatOpenedRecently(ctx.admin, ctx.adminId, id))) {
    return (
      <div className="max-w-2xl">
        <PageTitle back={BACK} sub={`${messageCount ?? 0} messages`}>
          {title}
        </PageTitle>
        <Notice msg={msg} />
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="flex items-start gap-2.5 text-sm leading-relaxed">
            <Icon name="lock" className="mt-0.5 flex-none text-[18px]" />
            <span>
              This is a private chat. Say why you are opening it. Your name, the time and the reason go in the log, and
              you can read it for {CHAT_ACCESS_HOURS} hours.
            </span>
          </p>
          <form action={openChat} className="mt-4">
            <input type="hidden" name="conversation_id" value={id} />
            <input type="hidden" name="as" value={as} />
            <ReasonPicker reasons={CHAT_OPEN} required minLength={5} />
            <button
              type="submit"
              className="mt-4 inline-flex min-h-12 items-center justify-center rounded-full bg-control px-6 text-[15px] font-extrabold text-control-foreground tap hover:opacity-90 active:scale-[.98]"
            >
              Open Chat
            </button>
          </form>
        </div>
        {accessLog}
      </div>
    );
  }

  const [{ data: msgData }, { data: unsentData }, { data: hideData }, { data: reportData }] = await Promise.all([
    ctx.admin
      .from("messages")
      .select("id, sender_id, type, body, photo_url, location_label, created_at, unsent_at, warning")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true })
      .limit(2000),
    ctx.admin.from("message_unsent").select("message_id, body, photo_url").eq("conversation_id", id),
    ctx.admin.from("message_hides").select("user_id, message_id"),
    ctx.admin
      .from("reports")
      .select("id, message_id, reporter_id, subject, details, status, created_at")
      .eq("category", "chat_message")
      .not("message_id", "is", null),
  ]);
  const messages = (msgData ?? []) as Message[];
  const ids = new Set(messages.map((m) => m.id));
  const unsent = new Map(
    ((unsentData ?? []) as { message_id: string; body: string | null; photo_url: string | null }[]).map((u) => [u.message_id, u]),
  );
  const hiddenBy = new Map<string, string[]>();
  for (const h of (hideData ?? []) as { user_id: string; message_id: string }[]) {
    if (ids.has(h.message_id)) hiddenBy.set(h.message_id, [...(hiddenBy.get(h.message_id) ?? []), h.user_id]);
  }
  type Report = { id: string; message_id: string; reporter_id: string; subject: string; details: string | null; status: string; created_at: string };
  const reports = new Map<string, Report[]>();
  for (const r of (reportData ?? []) as Report[]) {
    if (ids.has(r.message_id)) reports.set(r.message_id, [...(reports.get(r.message_id) ?? []), r]);
  }

  // Whose side is on the right, as in their own app.
  const meId = as === "seller" ? sellerUserId : convo.buyer_id;
  const otherReadAt = as === "seller" ? convo.buyer_last_read_at : convo.seller_last_read_at;
  const readMs = otherReadAt ? new Date(otherReadAt).getTime() : 0;
  const nameOf = (uid: string) => (uid === convo.buyer_id ? buyerName : uid === sellerUserId ? sellerName : "Someone");
  const roleOf = (uid: string) => (uid === convo.buyer_id ? "Customer" : "Provider");
  const day = (at: string) => formatDate(at, "en", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const time = (at: string) => formatTime(at, "en");
  const dayKey = (at: string) => new Date(at).toDateString();
  const reportCount = [...reports.values()].reduce((n, r) => n + r.length, 0);
  const warningCount = messages.filter((m) => m.warning).length;

  return (
    <div className="max-w-3xl">
      <PageTitle back={BACK} sub={`${messages.length} messages · ${reportCount} reported · ${warningCount} with a warning`}>
        {title}
      </PageTitle>
      <Notice msg={msg} />

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={`/admin/users/${convo.buyer_id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3.5 font-extrabold hover:bg-formula">
          <Icon name="person" className="text-[15px]" />
          {buyerName}, Customer
        </Link>
        {sellerUserId ? (
          <Link href={`/admin/users/${sellerUserId}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3.5 font-extrabold hover:bg-formula">
            <Icon name="storefront" className="text-[15px]" />
            {sellerName}, Provider
          </Link>
        ) : null}
        {convo.booking_id ? (
          <Link href={`/admin/bookings/${convo.booking_id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3.5 font-extrabold hover:bg-formula">
            <Icon name="event" className="text-[15px]" />
            Booking {bookingRef(convo.booking_id)}
          </Link>
        ) : null}
      </div>

      <FilterChips
        items={[
          { label: `As ${buyerName.split(" ")[0]} Sees It`, href: `/admin/chats/${id}?as=buyer`, current: as === "buyer" },
          { label: `As ${sellerName.split(" ")[0]} Sees It`, href: `/admin/chats/${id}?as=seller`, current: as === "seller" },
        ]}
      />

      <div className="rounded-2xl border border-border bg-background px-4 pb-5 pt-2 sm:px-6">
        {messages.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No messages yet.</p> : null}
        {messages.map((m, i) => {
          const mine = m.sender_id === meId;
          const prev = messages[i - 1];
          const showDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
          const kept = unsent.get(m.id);
          const words = m.unsent_at ? kept?.body : m.body;
          const photoPath = m.unsent_at ? kept?.photo_url : m.photo_url;
          const hid = hiddenBy.get(m.id) ?? [];
          const rs = reports.get(m.id) ?? [];
          return (
            <div key={m.id}>
              {showDay ? <p className="mb-2 mt-4 text-center text-[11px] font-extrabold text-muted-foreground">{day(m.created_at)}</p> : null}
              <div className={cn("mt-3 flex flex-col", mine ? "items-end" : "items-start")}>
                <span className="mb-1 px-1 text-[11px] font-extrabold text-muted-foreground">
                  {nameOf(m.sender_id)} · {roleOf(m.sender_id)}
                </span>
                {m.type === "photo" && photoPath ? (
                  <img
                    src={`/admin/chats/photo/${m.id}`}
                    alt="Shared photo"
                    className={cn("max-h-[280px] max-w-[70%] rounded-xl border border-border bg-surface-muted object-contain", m.unsent_at && "opacity-60")}
                  />
                ) : m.type === "location" ? (
                  <span className="inline-flex max-w-[86%] items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-[13px] font-semibold">
                    <Icon name="location_on" className="text-base" />
                    {m.location_label ?? "Location shared"}
                  </span>
                ) : (
                  <div
                    className={cn(
                      "max-w-[86%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-snug lg:max-w-[70%]",
                      mine ? "bg-control text-control-foreground" : "border border-border bg-surface text-foreground",
                      m.unsent_at && "border border-dashed border-border-strong bg-transparent text-muted-foreground",
                    )}
                  >
                    {words ?? ""}
                  </div>
                )}
                <span className="mt-1 flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
                  {time(m.created_at)}
                  {mine ? (readMs >= new Date(m.created_at).getTime() ? <Icon name="done_all" label="Read" className="text-[15px] text-foreground" /> : <Icon name="check" label="Sent" className="text-[13px]" />) : null}
                </span>
                {m.unsent_at || m.warning || hid.length || rs.length ? (
                  <div className={cn("mt-1.5 flex max-w-[86%] flex-wrap gap-1.5", mine ? "justify-end" : "justify-start")}>
                    {m.unsent_at ? <Badge variant="neutral">Unsent at {time(m.unsent_at)}</Badge> : null}
                    {m.warning ? <Badge variant="warning">Warning: {WARNING_LABEL[m.warning] ?? m.warning}</Badge> : null}
                    {hid.map((uid) => (
                      <Badge key={uid} variant="neutral">Deleted for themselves by {nameOf(uid)}</Badge>
                    ))}
                  </div>
                ) : null}
                {rs.map((r) => (
                  <div key={r.id} className={cn("mt-1.5 max-w-[86%] rounded-xl bg-danger-bg px-3 py-2 text-[12px] leading-snug text-danger", mine ? "text-right" : "")}>
                    <p className={cn("flex items-center gap-1 font-extrabold", mine && "justify-end")}>
                      <Icon name="flag" className="flex-none text-[12px]" />
                      Reported by {nameOf(r.reporter_id)}: {REPORT_REASON[r.subject] ?? r.subject}
                    </p>
                    <p className="mt-0.5">
                      {when(r.created_at)} · {r.status === "open" ? "Open" : r.status === "reviewing" ? "Reviewing" : "Resolved"}
                      {r.details ? ` · "${r.details}"` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {buyerName} last opened the chat {convo.buyer_last_read_at ? when(convo.buyer_last_read_at) : "never"}. {sellerName} last opened it{" "}
        {convo.seller_last_read_at ? when(convo.seller_last_read_at) : "never"}.
      </p>
      {accessLog}
    </div>
  );
}
