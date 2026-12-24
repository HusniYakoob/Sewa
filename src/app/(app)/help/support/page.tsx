import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { MarqueeText } from "@/components/ui/marquee-text";
import { createClient } from "@/lib/supabase/server";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDateTime } from "@/i18n/format";
import { STATUS_BADGE, TOPIC_ICON, isSupportTopic, type SupportStatus } from "@/lib/support";

/** Every help chat the person has had with Sewa, newest first. */
export default async function HelpChatsPage() {
  const [t, locale, supabase] = await Promise.all([getDictionary(), getLocale(), createClient()]);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const s = t.support;
  const { data } = await supabase
    .from("support_tickets")
    .select("id, topic, status, booking_id, last_message_at, user_read_at")
    .eq("user_id", user.id)
    .order("last_message_at", { ascending: false })
    .limit(50);
  const rows = (data ?? []) as {
    id: string;
    topic: string;
    status: SupportStatus;
    booking_id: string | null;
    last_message_at: string;
    user_read_at: string;
  }[];

  return (
    <div className="pb-24">
      <AppHeader title={s.title} subtitle={s.subtitle} backHref="/help" backLabel={t.account.help.title} />
      <div className="px-5 pt-4">
        <Link href="/help/support/new" className={buttonVariants({ block: true })}>
          <Icon name="add_comment" />
          {s.newChat}
        </Link>
        {rows.length === 0 ? (
          <EmptyState icon="support_agent" title={s.empty} description={s.emptyBody} className="mt-5" />
        ) : (
          <ul className="mt-5 overflow-hidden rounded-xl border border-border bg-surface">
            {rows.map((r) => {
              const unread = new Date(r.last_message_at) > new Date(r.user_read_at);
              const topic = isSupportTopic(r.topic) ? s.topics[r.topic] : s.topics.other;
              return (
                <li key={r.id} className="border-b border-border last:border-b-0">
                  <Link href={`/help/support/${r.id}`} className="flex min-h-[64px] items-center gap-3 px-3.5 py-2.5 tap hover:bg-formula">
                    <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-[10px] bg-surface-muted">
                      <Icon name={isSupportTopic(r.topic) ? TOPIC_ICON[r.topic] : "help"} className="text-[19px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <MarqueeText className="text-[14px] font-extrabold">{topic}</MarqueeText>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {r.booking_id ? fill(s.aboutBooking, { ref: `SW-${r.booking_id.slice(0, 5).toUpperCase()}` }) : s.noBooking}
                        {" · "}
                        {formatDateTime(r.last_message_at, locale)}
                      </span>
                    </span>
                    {unread ? <Badge variant="info">{s.newReply}</Badge> : <Badge variant={STATUS_BADGE[r.status]}>{s.status[r.status]}</Badge>}
                    <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
