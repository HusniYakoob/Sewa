import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { DetailRow, Notice, Panel, RowList, Timeline } from "../booking-ui";
import { formatLKR } from "@/lib/pricing";
import { WithdrawButton } from "./withdraw-button";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";

export default async function BookingRequestedPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returned?: string }>;
}) {
  const { id } = await params;
  const { returned } = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect("/welcome");
  const t = await getDictionary();
  const w = t.booking.requested;
  const tag = dateTag(await getLocale());

  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, paid_at, scheduled_at, total_charged, buyer_id, service:services(title), seller:seller_profiles(id, user_id, profile:profiles(full_name))",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data || data.buyer_id !== profile.id) notFound();
  const booking = data as unknown as {
    id: string;
    status: string;
    paid_at: string | null;
    scheduled_at: string;
    total_charged: number;
    service: { title: string } | null;
    seller: { id: string; user_id: string; profile: { full_name: string } | null } | null;
  };

  if (booking.status !== "pending") redirect(`/booking/${id}`);
  if (!booking.paid_at) {
    if (!returned) redirect(`/pay/${id}`);
    // Back from PayHere before its confirmation reached us: check again shortly.
    return (
      <div className="pb-24">
        <meta httpEquiv="refresh" content="4" />
        <AppHeader title={w.confirmingTitle} backHref={`/pay/${id}`} />
        <div className="mt-4 flex flex-col gap-[11px] px-5">
          <Notice tone="warning" icon="hourglass_top">
            {w.confirmingBody}
          </Notice>
          <Link href={`/pay/${id}`} className={buttonVariants({ variant: "outline", block: true })}>
            {w.didNotGoThrough}
          </Link>
        </div>
      </div>
    );
  }

  const fullName = booking.seller?.profile?.full_name;
  const sellerName = fullName ?? w.yourPro;
  const firstName = fullName ? fullName.split(" ")[0] : w.yourPro;

  const u = t.booking.ui;
  const scheduled = new Date(booking.scheduled_at);

  return (
    <div className="pb-24">
      <AppHeader
        title={fill(w.sentTo, { name: firstName })}
        subtitle={fill(w.body, { name: firstName })}
        backHref="/bookings"
      />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <Panel
          title={booking.service?.title ?? t.booking.form.service}
          action={<Badge variant="info">{t.booking.list.chipAwaiting}</Badge>}
        >
          <div className="mt-2.5 flex items-center gap-[11px]">
            <Avatar name={sellerName} />
            <p className="min-w-0 text-[15px] font-extrabold tracking-tight">{sellerName}</p>
          </div>
          <RowList className="mt-3">
            <DetailRow
              icon="calendar_month"
              label={u.scheduledTime}
              sub={`${scheduled.toLocaleDateString(tag, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}, ${scheduled.toLocaleTimeString(tag, { hour: "numeric", minute: "2-digit" })}`}
            />
            <DetailRow
              icon="payments"
              label={t.booking.detail.paid}
              sub={formatLKR(booking.total_charged)}
            />
          </RowList>
        </Panel>

        <Panel title={u.progress}>
          <Timeline
            steps={[u.stepRequested, u.stepConfirmed, u.stepArrived, u.stepInProgress, u.stepComplete]}
            current={0}
          />
        </Panel>

        <div className="mt-1 flex flex-col gap-2">
          {booking.seller ? (
            <Link
              href={`/chats/start?seller=${booking.seller.id}`}
              className={buttonVariants({ variant: "outline", block: true })}
            >
              <Icon name="chat_bubble" />
              {fill(w.message, { name: firstName })}
            </Link>
          ) : null}
          <Link href="/bookings" className={buttonVariants({ variant: "secondary", block: true })}>
            {w.viewInBookings}
          </Link>
          <WithdrawButton bookingId={booking.id} />
        </div>
      </div>
    </div>
  );
}
