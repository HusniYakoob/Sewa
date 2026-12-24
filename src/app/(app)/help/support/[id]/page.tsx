import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatTime } from "@/i18n/format";
import { STATUS_BADGE, SUPPORT_HOURS, hourDate, isSupportTopic, supportOpenNow, type SupportStatus } from "@/lib/support";
import { HelpThread, type HelpMsg } from "./help-thread";

/** One help chat with Sewa: the messages, a reply box, and a rating once solved. */
export default async function HelpChatPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, t, locale, supabase] = await Promise.all([params, getDictionary(), getLocale(), createClient()]);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = t.support;

  const { data: ticket } = await supabase
    .from("support_tickets")
    .select("id, topic, status, booking_id, rating")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!ticket) notFound();
  const { data: rows } = await supabase
    .from("support_messages")
    .select("id, sender_id, from_staff, body, created_at")
    .eq("ticket_id", id)
    .order("created_at");
  const messages = (rows ?? []) as HelpMsg[];

  // Staff are shown by first name only.
  const staffIds = [...new Set(messages.filter((m) => m.from_staff && m.sender_id).map((m) => m.sender_id as string))];
  const staffNames: Record<string, string> = {};
  if (staffIds.length) {
    try {
      const { data: people } = await createAdminClient().from("profiles").select("id, full_name").in("id", staffIds);
      for (const p of people ?? []) staffNames[p.id] = (p.full_name ?? "").split(" ")[0];
    } catch {
      // Names fall back to "Sewa Support".
    }
  }
  await supabase.rpc("mark_support_read", { p_ticket: id });

  const status = ticket.status as SupportStatus;
  const topic = isSupportTopic(ticket.topic) ? s.topics[ticket.topic] : s.topics.other;
  const ref = ticket.booking_id ? fill(s.aboutBooking, { ref: `SW-${ticket.booking_id.slice(0, 5).toUpperCase()}` }) : s.noBooking;
  const hours = supportOpenNow()
    ? fill(s.hours, {
        open: formatTime(hourDate(SUPPORT_HOURS.open), locale),
        close: formatTime(hourDate(SUPPORT_HOURS.close), locale),
      })
    : fill(s.closedNow, { time: formatTime(hourDate(SUPPORT_HOURS.open), locale) });

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <AppHeader
        title={topic}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_BADGE[status]}>{s.status[status]}</Badge>
            <span>{ref}</span>
          </span>
        }
        backHref="/help/support"
        backLabel={s.title}
      />
      <HelpThread
        ticketId={id}
        status={status}
        rated={ticket.rating != null}
        initial={messages}
        staffNames={staffNames}
        hoursNote={ticket.topic === "unsafe" ? s.safetyNote : hours}
        safety={ticket.topic === "unsafe"}
      />
    </div>
  );
}
