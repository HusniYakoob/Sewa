import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { MarqueeText } from "@/components/ui/marquee-text";
import { createClient } from "@/lib/supabase/server";
import { getCurrentSellerProfile } from "@/lib/auth";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDateTime, formatTime } from "@/i18n/format";
import { SUPPORT_HOURS, TOPIC_ICON, hourDate, isSupportTopic, supportOpenNow, topicsFor } from "@/lib/support";
import { Notice } from "@/app/(app)/booking/[id]/booking-ui";
import { buttonVariants } from "@/components/ui/button";
import { StartForm } from "./start-form";

type Booking = {
  id: string;
  buyer_id: string;
  scheduled_at: string;
  status: string;
  service: { title: string } | null;
};

const rowClass = "flex min-h-[60px] items-center gap-3 px-3.5 py-2.5 tap hover:bg-formula";

/**
 * Start a help chat in three short steps: the booking (or none), the problem,
 * then a tip that often solves it and the first message.
 */
export default async function NewHelpChatPage({
  searchParams,
}: {
  searchParams: Promise<{ booking?: string; topic?: string }>;
}) {
  const [{ booking: bookingParam, topic: topicParam }, t, locale, supabase] = await Promise.all([
    searchParams,
    getDictionary(),
    getLocale(),
    createClient(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  const s = t.support;
  const seller = await getCurrentSellerProfile();

  const select = "id, buyer_id, scheduled_at, status, service:services(title)";
  let booking: Booking | null = null;
  if (bookingParam && bookingParam !== "none") {
    const { data } = await supabase.from("bookings").select(select).eq("id", bookingParam).maybeSingle();
    booking = (data as unknown as Booking | null) ?? null;
    if (!booking) redirect("/help/support/new");
  }
  const who: "buyer" | "seller" | "none" = !booking ? "none" : booking.buyer_id === user.id ? "buyer" : "seller";
  const ref = booking ? `SW-${booking.id.slice(0, 5).toUpperCase()}` : null;
  const back = bookingParam
    ? topicParam
      ? `/help/support/new?booking=${bookingParam}`
      : bookingParam !== "none"
        ? `/booking/${bookingParam}`
        : "/help/support/new"
    : "/help/support";

  // Step 1: which booking.
  if (!bookingParam) {
    const ors = [`buyer_id.eq.${user.id}`, seller ? `seller_id.eq.${seller.id}` : null].filter(Boolean).join(",");
    const { data } = await supabase
      .from("bookings")
      .select(select)
      .or(ors)
      .not("paid_at", "is", null)
      .order("scheduled_at", { ascending: false })
      .limit(10);
    const list = (data ?? []) as unknown as Booking[];
    return (
      <div className="pb-24">
        <AppHeader title={s.pickBooking} subtitle={s.pickBookingBody} backHref={back} backLabel={s.title} />
        <div className="px-5 pt-4">
          <ul className="overflow-hidden rounded-xl border border-border bg-surface">
            {list.map((b) => (
              <li key={b.id} className="border-b border-border">
                <Link href={`/help/support/new?booking=${b.id}`} className={rowClass}>
                  <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-[10px] bg-surface-muted">
                    <Icon name="event" className="text-[19px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <MarqueeText className="text-[14px] font-extrabold">{b.service?.title ?? t.booking.form.service}</MarqueeText>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {formatDateTime(b.scheduled_at, locale)} · {t.status[b.status as keyof typeof t.status] ?? b.status}
                    </span>
                  </span>
                  <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
                </Link>
              </li>
            ))}
            <li>
              <Link href="/help/support/new?booking=none" className={rowClass}>
                <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-[10px] bg-surface-muted">
                  <Icon name="person" className="text-[19px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-extrabold">{s.notBooking}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{s.notBookingSub}</span>
                </span>
                <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
              </Link>
            </li>
          </ul>
          {list.length === 0 ? <p className="mt-3 text-center text-xs text-muted-foreground">{s.noBookings}</p> : null}
        </div>
      </div>
    );
  }

  // Step 2: which problem.
  const topics = topicsFor(who);
  const topic = topicParam && isSupportTopic(topicParam) && topics.includes(topicParam) ? topicParam : null;
  const bookingQuery = booking ? booking.id : "none";
  if (!topic) {
    return (
      <div className="pb-24">
        <AppHeader
          title={s.pickProblem}
          subtitle={booking ? `${booking.service?.title ?? ""} · ${ref}` : s.notBooking}
          backHref={back}
          backLabel={s.title}
        />
        <div className="px-5 pt-4">
          <ul className="overflow-hidden rounded-xl border border-border bg-surface">
            {topics.map((k) => (
              <li key={k} className="border-b border-border last:border-b-0">
                <Link href={`/help/support/new?booking=${bookingQuery}&topic=${k}`} className={rowClass}>
                  <span
                    className={
                      k === "unsafe"
                        ? "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-[10px] bg-danger-bg text-danger"
                        : "flex h-[37px] w-[37px] flex-none items-center justify-center rounded-[10px] bg-surface-muted"
                    }
                  >
                    <Icon name={TOPIC_ICON[k]} className="text-[19px]" />
                  </span>
                  <span className="min-w-0 flex-1 text-[14px] font-extrabold">{s.topics[k]}</span>
                  <Icon name="chevron_right" className="flex-none text-lg text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  // Step 3: a tip that may solve it, then the first message.
  const link =
    topic === "refund"
      ? { href: "/refunds", label: s.openRefunds }
      : booking && ["late", "no_show", "not_home", "not_finished", "price_changed"].includes(topic)
        ? { href: `/booking/${booking.id}`, label: s.openBooking }
        : null;
  return (
    <div className="pb-24">
      <AppHeader
        title={s.topics[topic]}
        subtitle={booking ? `${booking.service?.title ?? ""} · ${ref}` : s.notBooking}
        backHref={back}
        backLabel={s.pickProblem}
      />
      <div className="flex flex-col gap-3 px-5 pt-4">
        {topic === "unsafe" ? (
          <div className="flex flex-col gap-2 rounded-xl border border-danger/30 bg-danger-bg p-3.5">
            <p className="text-[14px] font-extrabold text-danger">{s.tips.unsafe}</p>
            <div className="grid grid-cols-2 gap-2">
              <a href="tel:119" className={buttonVariants({ variant: "destructive", block: true })}>
                <Icon name="local_police" />
                119
              </a>
              <a href="tel:1990" className={buttonVariants({ variant: "outline", block: true })}>
                <Icon name="ambulance" />
                1990
              </a>
            </div>
          </div>
        ) : (
          <Notice icon="lightbulb">{s.tips[topic]}</Notice>
        )}
        {link ? (
          <Link href={link.href} className={buttonVariants({ variant: "outline", block: true })}>
            {link.label}
            <Icon name="chevron_right" />
          </Link>
        ) : null}
        <h2 className="mt-3 text-[19px]">{s.stillNeed}</h2>
        <StartForm topic={topic} bookingId={booking?.id ?? null} />
        <p className="text-center text-xs text-muted-foreground">
          {supportOpenNow()
            ? fill(s.hours, {
                open: formatTime(hourDate(SUPPORT_HOURS.open), locale),
                close: formatTime(hourDate(SUPPORT_HOURS.close), locale),
              })
            : fill(s.closedNow, { time: formatTime(hourDate(SUPPORT_HOURS.open), locale) })}
        </p>
      </div>
    </div>
  );
}
