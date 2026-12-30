import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isUuid, requireAdmin } from "@/lib/server/guards";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { formatDateTime } from "@/i18n/format";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { isSupportTopic } from "@/lib/support";
import { formatLKR } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { ActionPanel, Notice, PageTitle, SectionTitle } from "../../ui";
import { field } from "../../field-class";
import { ReplyBox } from "../reply-box";
import { handleSos, updateTicket } from "../actions";

const TOPICS = DICTIONARIES.en.support.topics;
const QUEUE_LABEL = { safety: "Safety", money: "Money", general: "General" } as const;
const STATUS_LABEL = { open: "Open", waiting: "Waiting for Them", solved: "Solved" } as const;

const smallBtn =
  "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 text-[13px] font-extrabold tap hover:bg-formula";

/** One help chat: the person, their booking, any SOS alert, the thread and the answer box. */
export default async function SupportTicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const [{ id }, { msg }] = await Promise.all([params, searchParams]);
  const ctx = await requireAdmin("support");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const { data: ticket } = await ctx.admin
    .from("support_tickets")
    .select("id, user_id, booking_id, topic, queue, status, assigned_to, rating, rating_note, created_at, solved_at")
    .eq("id", id)
    .maybeSingle();
  if (!ticket) notFound();
  const [{ data: person }, { data: messages }, { data: alerts }, { data: booking }] = await Promise.all([
    ctx.admin.from("profiles").select("id, full_name, email, phone, locale, created_at").eq("id", ticket.user_id).maybeSingle(),
    ctx.admin.from("support_messages").select("id, sender_id, from_staff, internal, body, created_at").eq("ticket_id", id).order("created_at"),
    ctx.admin
      .from("sos_alerts")
      .select("id, lat, lng, created_at, handled_at, handled_by, handled_note")
      .eq("ticket_id", id)
      .order("created_at", { ascending: false }),
    ticket.booking_id
      ? ctx.admin
          .from("bookings")
          .select("id, status, scheduled_at, total_charged, buyer_id, seller_id, location, service:services(title)")
          .eq("id", ticket.booking_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const staffIds = [
    ...new Set(
      [ticket.assigned_to, ...(messages ?? []).filter((m) => m.from_staff).map((m) => m.sender_id), ...(alerts ?? []).map((a) => a.handled_by)].filter(
        Boolean,
      ),
    ),
  ] as string[];
  const { data: staff } = staffIds.length ? await ctx.admin.from("profiles").select("id, full_name").in("id", staffIds) : { data: [] };
  const staffName = new Map(((staff ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name ?? "Staff"]));

  // The other person on the booking, and their chat, if any.
  let other: { id: string; name: string; role: string } | null = null;
  let convoId: string | null = null;
  if (booking) {
    const { data: sp } = await ctx.admin.from("seller_profiles").select("user_id").eq("id", booking.seller_id).maybeSingle();
    const sellerUser = sp?.user_id ?? null;
    const otherId = booking.buyer_id === ticket.user_id ? sellerUser : booking.buyer_id;
    if (otherId) {
      const { data: o } = await ctx.admin.from("profiles").select("full_name").eq("id", otherId).maybeSingle();
      other = { id: otherId, name: o?.full_name ?? "Someone", role: booking.buyer_id === ticket.user_id ? "Provider" : "Customer" };
    }
    const { data: c } = await ctx.admin
      .from("conversations")
      .select("id")
      .eq("buyer_id", booking.buyer_id)
      .eq("seller_id", booking.seller_id)
      .limit(1)
      .maybeSingle();
    convoId = c?.id ?? null;
  }

  const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });
  const name = person?.full_name ?? "Someone";
  const lang = person?.locale === "si" || person?.locale === "ta" ? person.locale : "en";
  const topic = isSupportTopic(ticket.topic) ? TOPICS[ticket.topic] : "Something Else";
  const openAlerts = (alerts ?? []).filter((a) => !a.handled_at);
  const service = (booking?.service as unknown as { title: string } | null)?.title;

  return (
    <div>
      <PageTitle
        back={{ href: "/admin/support", label: "Support Inbox" }}
        sub={`${QUEUE_LABEL[ticket.queue as keyof typeof QUEUE_LABEL]} · ${STATUS_LABEL[ticket.status as keyof typeof STATUS_LABEL]} · Started ${when(ticket.created_at)}`}
      >
        {name} · {topic}
      </PageTitle>
      <Notice msg={msg} />

      {openAlerts.map((a) => (
        <section key={a.id} className="mb-4 rounded-xl border border-danger/40 bg-danger-bg p-3.5">
          <p className="flex items-center gap-2 text-[15px] font-extrabold text-danger">
            <Icon name="sos" className="text-[20px]" />
            SOS pressed {when(a.created_at)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {person?.phone ? (
              <a href={`tel:${person.phone}`} className={smallBtn}>
                <Icon name="call" className="text-[16px]" />
                Call {name.split(" ")[0]} {person.phone}
              </a>
            ) : null}
            {a.lat != null && a.lng != null ? (
              <a href={`https://maps.google.com/?q=${a.lat},${a.lng}`} target="_blank" rel="noreferrer" className={smallBtn}>
                <Icon name="location_on" className="text-[16px]" />
                Open Their Place on the Map
              </a>
            ) : (
              <span className="text-xs font-semibold text-danger">No place shared</span>
            )}
          </div>
          <form action={handleSos} className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="alert_id" value={a.id} />
            <input type="hidden" name="ticket_id" value={id} />
            <label htmlFor={`sos-note-${a.id}`} className="text-[13px] font-extrabold">
              What was done
            </label>
            <textarea id={`sos-note-${a.id}`} name="note" rows={2} required minLength={5} maxLength={1000} className={cn(field, "px-3 py-2")} />
            <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-full bg-danger px-4 text-[13px] font-extrabold text-danger-foreground tap">
              Close the Alert
            </button>
          </form>
        </section>
      ))}

      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-xl border border-border p-3.5">
          <p className="text-xs font-extrabold text-muted-foreground">Person</p>
          <Link href={`/admin/users/${ticket.user_id}`} className="mt-1 flex items-center gap-1 text-[15px] font-extrabold hover:underline">
            {name}
            <Icon name="chevron_right" className="text-[16px]" />
          </Link>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[person?.email, person?.phone, `Writes in ${lang === "en" ? "English" : lang === "si" ? "Sinhala" : "Tamil"}`].filter(Boolean).join(" · ")}
          </p>
        </section>
        <section className="rounded-xl border border-border p-3.5">
          <p className="text-xs font-extrabold text-muted-foreground">Booking</p>
          {booking ? (
            <>
              <Link href={`/admin/bookings/${booking.id}`} className="mt-1 flex items-center gap-1 text-[15px] font-extrabold hover:underline">
                {service ?? "Booking"} · SW-{booking.id.slice(0, 5).toUpperCase()}
                <Icon name="chevron_right" className="text-[16px]" />
              </Link>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {when(booking.scheduled_at)} · {booking.status.replace(/_/g, " ")} · {formatLKR(Number(booking.total_charged))}
                {other ? ` · ${other.role}: ${other.name}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {other ? (
                  <Link href={`/admin/users/${other.id}`} className={smallBtn}>
                    {other.role}
                  </Link>
                ) : null}
                {convoId ? (
                  <Link href={`/admin/chats/${convoId}`} className={smallBtn}>
                    <Icon name="chat" className="text-[16px]" />
                    Their Chat
                  </Link>
                ) : null}
              </div>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-muted-foreground">Not about a booking</p>
          )}
        </section>
      </div>

      <SectionTitle>Messages</SectionTitle>
      <ul className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
        {(messages ?? []).map((m) => {
          const fromStaff = m.from_staff;
          return (
            <li key={m.id} className={cn("flex flex-col", fromStaff ? "items-end" : "items-start")}>
              <span className="mb-1 text-[11px] font-extrabold text-muted-foreground">
                {fromStaff ? (staffName.get(m.sender_id ?? "") ?? "Staff") : name}
                {m.internal ? " · Internal note" : ""}
              </span>
              <p
                className={cn(
                  "max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[14px] leading-snug [overflow-wrap:anywhere]",
                  m.internal
                    ? "border border-dashed border-warning bg-warning-bg"
                    : fromStaff
                      ? "bg-control text-control-foreground"
                      : "border border-border bg-surface",
                )}
              >
                {m.body}
              </p>
              <span className="mt-1 text-[11px] text-muted-foreground">{when(m.created_at)}</span>
            </li>
          );
        })}
      </ul>
      {ticket.rating ? (
        <p className="mt-3 text-[13px] font-bold">
          Rated {ticket.rating} out of 5{ticket.rating_note ? `: "${ticket.rating_note}"` : ""}
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_260px]">
        <ReplyBox ticketId={id} lang={lang} />
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-extrabold">
            {ticket.assigned_to ? `With ${staffName.get(ticket.assigned_to) ?? "staff"}` : "Nobody has taken this yet"}
          </p>
          {ticket.assigned_to !== ctx.adminId ? (
            <form action={updateTicket}>
              <input type="hidden" name="ticket_id" value={id} />
              <button name="what" value="assign" className={smallBtn}>
                <Icon name="person_add" className="text-[16px]" />
                Take This Chat
              </button>
            </form>
          ) : null}
          <ActionPanel label="Move to Another Line" icon="swap_horiz">
            <form action={updateTicket} className="flex flex-wrap gap-2">
              <input type="hidden" name="ticket_id" value={id} />
              {(["safety", "money", "general"] as const)
                .filter((q) => q !== ticket.queue)
                .map((q) => (
                  <button key={q} name="what" value={q} className={smallBtn}>
                    {QUEUE_LABEL[q]}
                  </button>
                ))}
            </form>
          </ActionPanel>
          <form action={updateTicket}>
            <input type="hidden" name="ticket_id" value={id} />
            {ticket.status === "solved" ? (
              <button name="what" value="reopen" className={smallBtn}>
                Open Again
              </button>
            ) : (
              <button name="what" value="solve" className={smallBtn}>
                <Icon name="check_circle" className="text-[16px]" />
                Mark Solved Without Answering
              </button>
            )}
          </form>
          <Badge variant="neutral" className="self-start">
            Kept a year after it is solved
          </Badge>
        </div>
      </div>

      {(alerts ?? []).some((a) => a.handled_at) ? (
        <>
          <SectionTitle>Closed SOS Alerts</SectionTitle>
          <ul className="flex flex-col gap-2">
            {(alerts ?? [])
              .filter((a) => a.handled_at)
              .map((a) => (
                <li key={a.id} className="text-[13px]">
                  Pressed {when(a.created_at)}, closed {when(a.handled_at as string)} by {staffName.get(a.handled_by ?? "") ?? "staff"}: {a.handled_note}
                </li>
              ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
