import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isUuid, requireAdmin } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { formatDateTime } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { Notice, PageTitle, SectionTitle } from "../../ui";
import { field } from "../../field-class";
import { updateReport } from "../actions";
import { REPORT_KIND, reportTitle } from "../labels";

const STATUS = { open: "Open", reviewing: "Being Looked At", resolved: "Closed" } as const;
const btn = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 text-[13px] font-extrabold tap hover:bg-formula";

/** One report with everything needed to act on it: both people, the booking, the message, and their history. */
export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin("reports");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();
  const { data: r } = await ctx.admin
    .from("reports")
    .select("id, reporter_id, reported_user_id, booking_id, category, subject, details, message_id, message_body, status, created_at, resolved_at, resolved_by, resolution_note")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const people = [r.reporter_id, r.reported_user_id, r.resolved_by].filter(Boolean) as string[];
  const [{ data: names }, { data: msgRow }, { data: earlier }] = await Promise.all([
    ctx.admin.from("profiles").select("id, full_name").in("id", people),
    r.message_id ? ctx.admin.from("messages").select("conversation_id, created_at").eq("id", r.message_id).maybeSingle() : Promise.resolve({ data: null }),
    r.reported_user_id
      ? ctx.admin.from("reports").select("id", { count: "exact", head: true }).eq("reported_user_id", r.reported_user_id).neq("id", id)
      : Promise.resolve({ data: null, count: 0 }),
  ]);
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Someone"]));
  const earlierCount = (earlier as unknown as { count?: number } | null)?.count ?? 0;
  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });
  const status = r.status as keyof typeof STATUS;

  return (
    <div>
      <PageTitle back={{ href: "/admin/reports", label: "Reports" }} sub={`${REPORT_KIND[r.category] ?? r.category} · ${STATUS[status]} · ${when(r.created_at)}`}>
        {reportTitle(r)}
      </PageTitle>
      <Notice msg={msg} />

      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-xl border border-border p-3.5">
          <p className="text-xs font-extrabold text-muted-foreground">Reported by</p>
          <Link href={`/admin/users/${r.reporter_id}`} className="mt-1 flex items-center gap-1 text-[15px] font-extrabold hover:underline">
            {nameOf.get(r.reporter_id)}
            <Icon name="chevron_right" className="text-[16px]" />
          </Link>
        </section>
        <section className="rounded-xl border border-border p-3.5">
          <p className="text-xs font-extrabold text-muted-foreground">About</p>
          {r.reported_user_id ? (
            <>
              <Link href={`/admin/users/${r.reported_user_id}`} className="mt-1 flex items-center gap-1 text-[15px] font-extrabold hover:underline">
                {nameOf.get(r.reported_user_id)}
                <Icon name="chevron_right" className="text-[16px]" />
              </Link>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {earlierCount === 0 ? "No other reports about them" : earlierCount === 1 ? "1 other report about them" : `${earlierCount} other reports about them`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-muted-foreground">No one named</p>
          )}
        </section>
      </div>

      {r.message_body ? (
        <>
          <SectionTitle>The Message</SectionTitle>
          <blockquote className="whitespace-pre-wrap rounded-xl border border-border bg-surface-muted p-3.5 text-[14px] [overflow-wrap:anywhere]">{r.message_body}</blockquote>
          {msgRow?.conversation_id ? (
            <Link href={`/admin/chats/${msgRow.conversation_id}`} className={cn(btn, "mt-2")}>
              <Icon name="chat" className="text-[16px]" />
              Open the Chat Around It
            </Link>
          ) : null}
        </>
      ) : null}

      {r.details ? (
        <>
          <SectionTitle>{r.category === "chat_message" ? "Their Note" : "What They Said"}</SectionTitle>
          <p className="whitespace-pre-wrap text-[14px] [overflow-wrap:anywhere]">{r.details}</p>
        </>
      ) : null}

      {r.booking_id ? (
        <Link href={`/admin/bookings/${r.booking_id}`} className={cn(btn, "mt-4")}>
          <Icon name="event" className="text-[16px]" />
          Booking SW-{r.booking_id.slice(0, 5).toUpperCase()}
        </Link>
      ) : null}

      <SectionTitle>What Was Done</SectionTitle>
      {status === "resolved" ? (
        <div className="flex flex-col gap-2">
          <p className="text-[14px]">
            <Badge variant="success">Closed</Badge> {r.resolved_at ? when(r.resolved_at) : ""} by {nameOf.get(r.resolved_by ?? "") ?? "staff"}
          </p>
          {r.resolution_note ? <p className="whitespace-pre-wrap text-[14px]">{r.resolution_note}</p> : null}
          <form action={updateReport}>
            <input type="hidden" name="report_id" value={id} />
            <button name="what" value="reopen" className={btn}>
              Open Again
            </button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {status === "open" ? (
            <form action={updateReport}>
              <input type="hidden" name="report_id" value={id} />
              <button name="what" value="reviewing" className={btn}>
                <Icon name="visibility" className="text-[16px]" />
                I Am Looking at This
              </button>
            </form>
          ) : null}
          <form action={updateReport} className="flex flex-col gap-2">
            <input type="hidden" name="report_id" value={id} />
            <input type="hidden" name="what" value="resolve" />
            <label htmlFor="resolution" className="text-[13px] font-extrabold">
              Close With a Note
            </label>
            <textarea
              id="resolution"
              name="note"
              rows={3}
              required
              minLength={5}
              maxLength={1000}
              placeholder="For example: warned the provider; refund sent; nothing wrong found"
              className={cn(field, "px-3 py-2.5")}
            />
            <button type="submit" className="inline-flex min-h-11 items-center justify-center self-start rounded-full bg-brand px-5 text-[13px] font-extrabold text-brand-foreground tap hover:bg-brand-hover">
              Close the Report
            </button>
          </form>
          <p className="text-xs text-muted-foreground">To warn, suspend or ban someone, open their page from above.</p>
        </div>
      )}
    </div>
  );
}
