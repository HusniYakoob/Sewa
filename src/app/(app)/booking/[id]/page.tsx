import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Kicker,
  Notice,
  Panel,
  PinTiles,
  RowIcon,
  RowList,
  DetailRow,
  Timeline,
  TicketCard,
  TicketCut,
  TicketField,
  TicketHead,
} from "./booking-ui";
import { listingArt, type ListingArtworkSource } from "@/lib/subcategory-art";
import { getCurrentSellerProfile } from "@/lib/auth";
import { BookingHelp } from "./booking-help";
import { SOS_STATUSES } from "@/lib/support";
import { RevealPin } from "./reveal-pin";
import { SellerJob } from "./seller-job";
import { bookingOpensChat } from "@/lib/chat-rule";
import { BookingRequestReview } from "./booking-request-review";
import { ReviewForm } from "./review-form";
import { RemindMe } from "./remind-me";
import { RateCustomer } from "./rate-customer";
import { CancelForm } from "./cancel-form";
import { RefundForm } from "./refund-form";
import { formatLKR, cancellationFee, sellerIsLate, withinHold } from "@/lib/pricing";
import { ConfirmDone, CustomerAbsent, ProviderLate, RunningLate, TimeChange } from "./booking-endings";
import { BuyerNotes, JobPhotos, OnMyWay, type JobPhoto } from "./job-day";
import { ChargeList, ChargeRequest, HourlyBill, HourlyStatus, SellerCharges, type ChargeRow } from "./job-charges";
import type { BookingStatus } from "@/lib/supabase/types";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate, formatTime } from "@/i18n/format";
import { nowMs } from "@/lib/clock";

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string; cancelled?: string; charge?: string }>;
}) {
  const { id } = await params;
  const { paid, cancelled, charge: chargeReturn } = await searchParams;
  const t = await getDictionary();
  const w = t.booking.detail;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, total_charged, service_amount, seller_net, seller_commission, price_unit, hourly_rate, min_hours, paid_hours, billed_hours, worked_minutes, commission_rate, final_service_amount, final_seller_net, unused_refund, scheduled_at, duration_hours, location, location_lat, location_lng, notes, buyer_id, seller_id, service_id, seller_approved_at, paid_at, started_at, arrived_at, cancelled_at, completed_at, cancellation_fee, outcome, late_reported_at, late_eta_at, on_way_at, on_way_eta, reschedule_proposed_at, reschedule_requested_by, reschedule_note, package:service_packages(name), service:services(title, custom_subcategory, category:categories(name, slug, remind_months), subcategory:subcategories(*)), seller:seller_profiles(nic_verified, profile:profiles(full_name))",
    )
    .eq("id", id)
    .maybeSingle();

  const booking = data as unknown as {
    id: string;
    status: BookingStatus;
    total_charged: number;
    service_amount: number;
    seller_net: number;
    seller_commission: number;
    price_unit: "job" | "hour";
    hourly_rate: number | null;
    min_hours: number | null;
    paid_hours: number | null;
    billed_hours: number | null;
    worked_minutes: number | null;
    commission_rate: number;
    final_service_amount: number | null;
    final_seller_net: number | null;
    unused_refund: number;
    scheduled_at: string;
    duration_hours: number;
    location: string | null;
    location_lat: number | null;
    location_lng: number | null;
    notes: string | null;
    buyer_id: string;
    seller_id: string;
    service_id: string;
    seller_approved_at: string | null;
    paid_at: string | null;
    started_at: string | null;
    arrived_at: string | null;
    cancelled_at: string | null;
    completed_at: string | null;
    cancellation_fee: number | null;
    outcome: string | null;
    late_reported_at: string | null;
    late_eta_at: string | null;
    on_way_at: string | null;
    on_way_eta: string | null;
    reschedule_proposed_at: string | null;
    reschedule_requested_by: "buyer" | "seller" | null;
    reschedule_note: string | null;
    package: { name: string } | null;
    service: ListingArtworkSource | null;
    seller: { nic_verified: boolean; profile: { full_name: string } | null } | null;
    buyer: { full_name: string; phone: string | null; created_at: string } | null;
  } | null;

  if (!booking) notFound();

  // Before and after photos (0034): rows only reach the two people on the
  // booking (RLS), then the private files get links that expire in an hour.
  const jobPhotos = { before: [] as JobPhoto[], after: [] as JobPhoto[] };
  if (["arrived", "in_progress", "completed", "disputed"].includes(booking.status)) {
    const { data: photoRows } = await supabase
      .from("booking_photos")
      .select("id, stage, path")
      .eq("booking_id", id)
      .order("created_at");
    const rows = (photoRows ?? []) as { id: string; stage: "before" | "after"; path: string }[];
    if (rows.length) {
      const { data: signed } = await createAdminClient()
        .storage.from("job-photos")
        .createSignedUrls(
          rows.map((r) => r.path),
          3600,
        );
      rows.forEach((r, i) => {
        const url = signed?.[i]?.signedUrl;
        if (url) jobPhotos[r.stage].push({ id: r.id, url });
      });
    }
  }

  // More time and extras on the job (0022): the open request and the rest.
  const { data: chargeRows } = await supabase
    .from("booking_charges")
    .select("id, kind, title, hours, total, status, service_amount, seller_net")
    .eq("booking_id", id)
    .order("created_at");
  const charges = (chargeRows ?? []) as ChargeRow[];
  const openCharge = charges.find((c) => c.status === "requested") ?? null;
  const paidCharges = charges.filter((c) => c.status === "paid");
  const hourly = booking.price_unit === "hour";
  const paidHours = Number(booking.paid_hours ?? 0);
  const minHours = Number(booking.min_hours ?? 1);

  // Seller view: job progression + PIN entry.
  if (booking.buyer_id !== user?.id) {
    // Requests reach the seller only once they are paid.
    if (booking.status === "pending" && !booking.paid_at) notFound();

    // The buyer's name and account age come from the server; the phone number
    // only through booking_contact(), which the database releases once the
    // booking is paid and accepted ("contact hidden until paid").
    try {
      const admin = createAdminClient();
      const { data: buyerRow } = await admin
        .from("profiles")
        .select("full_name, created_at")
        .eq("id", booking.buyer_id)
        .maybeSingle();
      if (buyerRow) booking.buyer = { ...buyerRow, phone: null };
    } catch {
      // leave booking.buyer as-is (null); components fall back gracefully
    }
    const { data: contactRows } = await supabase.rpc("booking_contact", { p_booking: id });
    const contact = (contactRows as { full_name: string; phone: string | null }[] | null)?.[0];
    if (contact && booking.buyer) booking.buyer.phone = contact.phone;

    const seller = await getCurrentSellerProfile();
    let planLabel = w.starterPlan;
    if (seller?.plan_id) {
      const { data: plan } = await supabase
        .from("plans")
        .select("name, commission_rate")
        .eq("id", seller.plan_id)
        .maybeSingle();
      if (plan) {
        planLabel = fill(w.planLabel, {
          name: plan.name,
          rate: Number((Number(plan.commission_rate) * 100).toFixed(1)),
        });
      }
    }

    const buyerName = booking.buyer?.full_name ?? w.customer;
    const timeChange =
      booking.reschedule_proposed_at && ["pending", "accepted"].includes(booking.status) ? (
        <TimeChange
          bookingId={booking.id}
          answering={booking.reschedule_requested_by !== "seller"}
          otherName={buyerName}
          currentAt={booking.scheduled_at}
          proposedAt={booking.reschedule_proposed_at}
          note={booking.reschedule_note}
        />
      ) : null;

    if (booking.status === "pending" && !booking.seller_approved_at) {
      const { data: scoreRows } = await supabase.rpc("buyer_rating_summary", { p_buyer: booking.buyer_id });
      const score = (scoreRows as { rating: number | null; ratings: number }[] | null)?.[0];
      return (
        <BookingRequestReview
          top={timeChange}
          bookingId={booking.id}
          buyerName={booking.buyer?.full_name ?? w.newCustomer}
          buyerSince={booking.buyer?.created_at ?? null}
          buyerScore={score && score.ratings > 0 ? { rating: Number(score.rating), count: score.ratings } : null}
          serviceTitle={booking.service?.title ?? t.booking.form.service}
          packageName={booking.package?.name ?? null}
          scheduledAt={booking.scheduled_at}
          durationHours={booking.duration_hours}
          location={booking.location}
          totalCharged={Number(booking.service_amount)}
          hourly={hourly ? { hours: paidHours, rate: Number(booking.hourly_rate) } : null}
          sellerCommission={Number(booking.seller_commission)}
          sellerNet={Number(booking.seller_net)}
          planLabel={planLabel}
        />
      );
    }

    // The provider's private rating of the customer, for 14 days after the job.
    const rateable = booking.status === "completed" || booking.outcome === "customer_absent";
    const endedAt = new Date(booking.completed_at ?? booking.cancelled_at ?? booking.scheduled_at).getTime();
    let rateCustomerSlot: React.ReactNode = null;
    if (rateable) {
      const { data: given } = await supabase.from("buyer_ratings").select("rating").eq("booking_id", id).maybeSingle();
      if (given || nowMs() < endedAt + 14 * 86_400_000) {
        rateCustomerSlot = (
          <RateCustomer bookingId={booking.id} buyerName={buyerName} rated={given ? Number(given.rating) : null} />
        );
      }
    }

    let review: { rating: number; comment: string | null } | null = null;
    let walletStatus: string | null = null;
    if (booking.status === "completed") {
      const [{ data: reviewRow }, { data: walletRow }] = await Promise.all([
        supabase.from("reviews").select("rating, comment").eq("booking_id", id).maybeSingle(),
        supabase
          .from("wallet_entries")
          .select("status")
          .eq("booking_id", id)
          .eq("type", "earning")
          .maybeSingle(),
      ]);
      review = reviewRow;
      walletStatus = walletRow?.status ?? null;
    }

    const total = Number(booking.total_charged);
    const absentFee = Math.round(total * 0.5 * 100) / 100;
    const actions =
      booking.status === "accepted" ? (
        <RunningLate
          bookingId={booking.id}
          buyerName={buyerName}
          scheduledAt={booking.scheduled_at}
          lateEtaAt={booking.late_eta_at}
        />
      ) : booking.status === "arrived" ? (
        <CustomerAbsent
          bookingId={booking.id}
          buyerName={buyerName}
          from={new Date(
            Math.max(
              new Date(booking.arrived_at ?? booking.scheduled_at).getTime(),
              new Date(booking.scheduled_at).getTime(),
            ) + 30 * 60_000,
          ).toISOString()}
          refund={total - absentFee}
          share={total > 0 ? Math.round(absentFee * (Number(booking.seller_net) / total) * 100) / 100 : 0}
        />
      ) : null;

    const during =
      booking.status === "in_progress" ? (
        <>
          {hourly ? (
            <HourlyStatus startedAt={booking.started_at} paidHours={paidHours} minHours={minHours} showClock={false} seller />
          ) : null}
          <SellerCharges
            bookingId={booking.id}
            buyerName={buyerName}
            hourly={hourly}
            hourlyRate={booking.hourly_rate === null ? null : Number(booking.hourly_rate)}
            commissionRate={Number(booking.commission_rate)}
            open={openCharge}
          />
          <ChargeList charges={charges} seller />
        </>
      ) : null;
    const completedExtras =
      booking.status === "completed" ? (
        <>
          {hourly && booking.billed_hours !== null ? (
            <HourlyBill
              workedMinutes={booking.worked_minutes}
              paidHours={paidHours}
              billedHours={Number(booking.billed_hours)}
              refund={Number(booking.unused_refund)}
              seller
            />
          ) : null}
          <ChargeList charges={charges} seller />
          <JobPhotos bookingId={booking.id} before={jobPhotos.before} after={jobPhotos.after} otherName={buyerName.split(" ")[0]} seller />
        </>
      ) : null;
    // What the job came to for the seller: the hours charged and paid extras
    // once it is done; before that, the booking and any extras paid so far.
    const jobAmount = Number(
      booking.final_service_amount ??
        Number(booking.service_amount) + paidCharges.reduce((n, c) => n + Number(c.service_amount), 0),
    );
    const net = Number(
      booking.final_seller_net ?? Number(booking.seller_net) + paidCharges.reduce((n, c) => n + Number(c.seller_net), 0),
    );

    return (
      <SellerJob
        top={timeChange}
        beforeArrive={
          booking.status === "accepted" && !booking.late_eta_at ? (
            <OnMyWay
              bookingId={booking.id}
              buyerName={buyerName.split(" ")[0]}
              scheduledAt={booking.scheduled_at}
              onWayEta={booking.on_way_eta}
            />
          ) : null
        }
        photos={
          <JobPhotos
            bookingId={booking.id}
            before={jobPhotos.before}
            after={jobPhotos.after}
            otherName={buyerName.split(" ")[0]}
            seller
            canBefore
            canAfter={booking.status === "in_progress"}
          />
        }
        actions={
          <>
            {actions}
            <BookingHelp bookingId={booking.id} sos={SOS_STATUSES.includes(booking.status)} />
          </>
        }
        during={during}
        completedExtras={completedExtras}
        closedNote={booking.outcome === "customer_absent" ? t.booking.endings.absentDone : undefined}
        bookingId={booking.id}
        status={booking.status}
        sellerApprovedAt={booking.seller_approved_at}
        title={booking.service?.title ?? t.booking.form.service}
        scheduledAt={booking.scheduled_at}
        startedAt={booking.started_at}
        location={booking.location}
        mapPin={booking.location_lat != null && booking.location_lng != null ? { lat: booking.location_lat, lng: booking.location_lng } : null}
        notes={booking.notes}
        totalCharged={jobAmount}
        sellerCommission={Math.round((jobAmount - net) * 100) / 100}
        sellerNet={net}
        buyerName={booking.buyer?.full_name ?? w.customer}
        buyerPhone={booking.buyer?.phone ?? null}
        chatOpen={bookingOpensChat(booking.status, booking.completed_at)}
        review={review}
        rateCustomer={rateCustomerSlot}
        walletStatus={walletStatus}
      />
    );
  }

  // Buyer view: unpaid goes to payment; paid and unanswered is the waiting screen.
  if (booking.status === "pending") {
    redirect(booking.paid_at ? `/booking/${id}/requested` : `/pay/${id}`);
  }

  // Buyer view.
  const { data: pinRow } = await supabase
    .from("booking_pins")
    .select("start_pin, end_pin")
    .eq("booking_id", id)
    .maybeSingle();
  const pins = pinRow as { start_pin: string; end_pin: string } | null;

  const { data: reviewRow } = await supabase
    .from("reviews")
    .select("rating, comment, visible_at, reply")
    .eq("booking_id", id)
    .maybeSingle();
  const review = reviewRow as { rating: number; comment: string | null; visible_at: string; reply: string | null } | null;

  // Remind Me (0038): the customer's reminder, and the suggestion from the
  // service type or, failing that, its category.
  let reminder: { months: number; remind_on: string; status: string } | null = null;
  let remindSuggested: number | null = null;
  if (booking.status === "completed") {
    const { data: rem } = await supabase
      .from("reminders")
      .select("months, remind_on, status")
      .eq("booking_id", id)
      .maybeSingle();
    reminder = rem as typeof reminder;
    const svc = booking.service as
      | { subcategory?: { remind_months?: number | null } | null; category?: { remind_months?: number | null } | null }
      | null;
    remindSuggested = svc?.subcategory?.remind_months ?? svc?.category?.remind_months ?? null;
  }

  const { data: refundRow } = await supabase
    .from("refunds")
    .select("status, amount")
    .eq("booking_id", id)
    .eq("kind", "dispute")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const refund = refundRow as { status: string; amount: number } | null;
  // Every refund on this booking has a note the buyer can keep or save as a PDF.
  const { data: noteRows } = await supabase
    .from("refunds")
    .select("id, amount, status, kind, created_at")
    .eq("booking_id", id)
    .eq("requester_id", user?.id ?? "")
    .neq("status", "rejected")
    .order("created_at");
  const refundNotes = (noteRows ?? []) as { id: string; amount: number; status: string; kind: string | null }[];
  const rn = t.booking.refundNote;

  const isPaid = Boolean(booking.paid_at) && !["pending", "cancelled", "declined"].includes(booking.status);
  const cancellable = ["pending", "accepted", "arrived"].includes(booking.status);
  const late = sellerIsLate(booking);
  const buyerFee = cancellationFee(booking.total_charged, new Date(booking.scheduled_at).getTime(), {
    arrived: booking.status === "arrived",
    bySeller: false,
    sellerLate: late,
  });
  const cancelNote =
    buyerFee > 0
      ? fill(w.cancelFeeNote, {
          fee: formatLKR(buyerFee),
          refund: formatLKR(booking.total_charged - buyerFee),
        })
      : w.fullRefundNote;
  const locale = await getLocale();

  // Reviews close 14 days after the job; until both sides rate, a review
  // waits until then to show.
  const doneAt = new Date(booking.completed_at ?? booking.scheduled_at).getTime();
  const reviewShowsBy = new Date(doneAt + 14 * 86_400_000).toISOString();
  const reviewOpen = nowMs() < doneAt + 14 * 86_400_000;

  const sched = new Date(booking.scheduled_at);
  const dateStr = formatDate(sched, locale, { weekday: "short", day: "numeric", month: "short" });
  const timeStr = formatTime(sched, locale);
  const ref = `SW-${id.slice(0, 5).toUpperCase()}`;
  const sellerName = booking.seller?.profile?.full_name ?? "";
  const closed = booking.status === "cancelled" || booking.status === "declined";
  const e = t.booking.endings;
  const fee = Number(booking.cancellation_fee ?? 0);
  const outcomeKey =
    booking.outcome === "buyer_cancelled" && fee > 0
      ? "buyer_cancelled_fee"
      : (booking.outcome as keyof typeof e.outcome | null);
  const outcomeNote =
    closed && outcomeKey && outcomeKey in e.outcome
      ? fill(e.outcome[outcomeKey], {
          fee: formatLKR(fee),
          refund: formatLKR(Number(booking.total_charged) - fee),
        })
      : null;
  // A Customer Not Available fee can be disputed while the seller's share is held.
  const absentDisputable =
    booking.status === "cancelled" &&
    booking.outcome === "customer_absent" &&
    fee > 0 &&
    withinHold(booking.cancelled_at);

  const u = t.booking.ui;
  const steps = [u.stepRequested, u.stepConfirmed, u.stepArrived, u.stepInProgress, u.stepComplete];
  const stepIndex: Partial<Record<BookingStatus, number>> = {
    accepted: 1,
    arrived: 2,
    in_progress: 3,
    completed: 4,
  };
  const currentStep = isPaid ? stepIndex[booking.status] : undefined;
  const statusVariant: Record<BookingStatus, "neutral" | "success" | "warning" | "danger" | "info"> = {
    pending: "warning",
    accepted: "success",
    declined: "danger",
    arrived: "info",
    in_progress: "info",
    completed: "success",
    cancelled: "danger",
    disputed: "warning",
  };
  const [fundsBefore, fundsAfter] = w.fundsRelease.split("{pin}");
  // What the customer has paid in all: the booking, then any more time or
  // extras approved on the day, less unused time returned when it ended.
  const paidTotal =
    Number(booking.total_charged) +
    paidCharges.reduce((n, c) => n + Number(c.total), 0) -
    Number(booking.unused_refund ?? 0);

  return (
    <div className="pb-24">
      <AppHeader
        title={
          booking.status === "cancelled"
            ? w.cancelledTitle
            : booking.status === "declined"
              ? w.declinedTitle
              : paid || isPaid
                ? w.confirmed
                : w.almostThere
        }
        subtitle={closed ? undefined : isPaid ? w.paidHeld : w.completePayment}
        backHref="/bookings"
      />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        {cancelled ? (
          <Notice tone="warning" icon="info">
            {w.paymentCancelled}
          </Notice>
        ) : null}

        {/* Ticket: ink header with the service, then the details, a tear line and the PINs. */}
        <TicketCard>
          <TicketHead
            kicker={w.sewaBooking}
            reference={ref}
            badge={<Badge variant={statusVariant[booking.status]}>{t.status[booking.status]}</Badge>}
            art={listingArt(booking.service)}
            title={booking.service?.title ?? t.booking.form.service}
            sub={
              sellerName || booking.seller?.nic_verified ? (
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  {sellerName ? <span>{fill(t.booking.receipt.withName, { name: sellerName })}</span> : null}
                  {sellerName && booking.seller?.nic_verified ? <span aria-hidden="true">·</span> : null}
                  {booking.seller?.nic_verified ? (
                    <span className="inline-flex items-center gap-1">
                      <Icon name="verified" className="text-sm" />
                      {w.nicVerified}
                    </span>
                  ) : null}
                </span>
              ) : null
            }
          />

          <div className="p-4">
            <dl className="grid grid-cols-3 gap-2.5">
              <TicketField label={w.date} value={dateStr} />
              <TicketField label={w.time} value={timeStr} />
              <TicketField label={w.paid} value={formatLKR(paidTotal)} />
            </dl>
            {booking.location ? (
              <p className="mt-3 flex items-start gap-2 text-xs font-semibold text-muted-foreground [overflow-wrap:anywhere]">
                <Icon name="location_on" className="mt-px flex-none text-base" />
                {booking.location}
              </p>
            ) : null}
            {!closed ? (
              <Notice icon="lock" className="mt-3">
                {fundsBefore}
                <b className="text-foreground">{w.endPinWord}</b>
                {fundsAfter}
              </Notice>
            ) : null}
          </div>

          <TicketCut />

          <div className="p-4">
            {isPaid && pins ? (
              <>
                <Kicker className="flex items-center gap-1.5">
                  <Icon name="key" className="text-sm" />
                  {w.startPin}
                </Kicker>
                <PinTiles pin={pins.start_pin} className="mt-2.5" />
                <div className="mt-4">
                  <RevealPin label={w.endPin} pin={pins.end_pin} />
                </div>
              </>
            ) : !closed ? (
              <p className="py-1 text-center text-[13px] text-muted-foreground">{w.pinsLater}</p>
            ) : null}
            <p
              className={cn(
                "text-center font-mono text-[11px] tracking-wide text-muted-foreground",
                !closed && "mt-3.5",
              )}
            >
              {t.booking.receipt.refLabel}: {ref}
            </p>
          </div>
        </TicketCard>

        {bookingOpensChat(booking.status, booking.completed_at) ? (
          <Link
            href={`/chats/start?booking=${booking.id}`}
            className={buttonVariants({ variant: "outline", block: true })}
          >
            <Icon name="chat_bubble" />
            {fill(t.booking.requested.message, { name: sellerName?.split(" ")[0] || t.booking.requested.yourPro })}
          </Link>
        ) : null}

        {outcomeNote ? (
          <Notice tone={booking.outcome === "customer_absent" ? "warning" : "neutral"} icon="info">
            {outcomeNote}
          </Notice>
        ) : null}

        {booking.reschedule_proposed_at && booking.status === "accepted" ? (
          <TimeChange
            bookingId={booking.id}
            answering={booking.reschedule_requested_by === "seller"}
            otherName={sellerName || t.booking.detail.customer}
            currentAt={booking.scheduled_at}
            proposedAt={booking.reschedule_proposed_at}
            note={booking.reschedule_note}
          />
        ) : null}

        {booking.status === "accepted" && booking.on_way_eta && !booking.arrived_at ? (
          <Notice tone="success" icon="directions_car">
            {fill(t.booking.jobDay.onWayBuyer, {
              name: sellerName?.split(" ")[0] || t.booking.requested.yourPro,
              time: formatTime(booking.on_way_eta, locale),
            })}
          </Notice>
        ) : null}

        {booking.status === "accepted" || (["arrived", "in_progress"].includes(booking.status) && booking.notes) ? (
          <BuyerNotes
            bookingId={booking.id}
            notes={booking.notes}
            sellerName={sellerName?.split(" ")[0] || t.booking.requested.yourPro}
            editable={booking.status === "accepted"}
          />
        ) : null}

        {booking.status === "accepted" && !booking.arrived_at ? (
          <ProviderLate
            bookingId={booking.id}
            sellerName={sellerName}
            due={booking.late_eta_at ?? booking.scheduled_at}
            lateEtaAt={booking.late_eta_at}
            total={Number(booking.total_charged)}
          />
        ) : null}

        {chargeReturn === "paid" && booking.status === "in_progress" ? (
          <Notice tone="success" icon="check_circle">
            {t.booking.charges.returned}
          </Notice>
        ) : null}

        {booking.status === "in_progress" && openCharge ? (
          <ChargeRequest bookingId={booking.id} charge={openCharge} sellerName={sellerName} />
        ) : null}

        {booking.status === "in_progress" && hourly ? (
          <HourlyStatus startedAt={booking.started_at} paidHours={paidHours} minHours={minHours} showClock />
        ) : null}

        {booking.status === "in_progress" ? <ConfirmDone bookingId={booking.id} sellerName={sellerName} /> : null}

        {booking.status === "completed" && hourly && booking.billed_hours !== null ? (
          <HourlyBill
            workedMinutes={booking.worked_minutes}
            paidHours={paidHours}
            billedHours={Number(booking.billed_hours)}
            refund={Number(booking.unused_refund)}
          />
        ) : null}

        {booking.status === "in_progress" || booking.status === "completed" ? (
          <ChargeList charges={charges} />
        ) : null}

        <JobPhotos
          bookingId={booking.id}
          before={jobPhotos.before}
          after={jobPhotos.after}
          otherName={sellerName?.split(" ")[0] || t.booking.requested.yourPro}
          seller={false}
        />

        {currentStep !== undefined ? (
          <Panel title={u.progress}>
            <Timeline steps={steps} current={currentStep} />
          </Panel>
        ) : null}

        {booking.status === "accepted" || booking.status === "completed" ? (
          <RowList className="mt-1">
            {booking.status === "accepted" ? (
              <Link href={`/bookings/${booking.id}/reschedule`} className="block hover:bg-formula">
                <DetailRow
                  icon="calendar_month"
                  label={t.booking.list.reschedule}
                  sub={u.rescheduleSub}
                  end={<Icon name="chevron_right" className="text-[15px]" />}
                />
              </Link>
            ) : (
              <Link href={`/bookings/${booking.id}/receipt`} className="block hover:bg-formula">
                <DetailRow
                  icon="receipt_long"
                  label={t.booking.receipt.title}
                  sub={u.receiptSub}
                  end={<Icon name="chevron_right" className="text-[15px]" />}
                />
              </Link>
            )}
          </RowList>
        ) : null}

        {refundNotes.length ? (
          <RowList className="mt-1">
            {refundNotes.map((n) => (
              <Link key={n.id} href={`/refunds/${n.id}`} className="block hover:bg-formula">
                <DetailRow
                  icon="currency_exchange"
                  label={`${rn.view} · ${formatLKR(Number(n.amount))}`}
                  sub={[n.kind ? (rn.kinds as Record<string, string>)[n.kind] : null, (rn.statuses as Record<string, string>)[n.status]]
                    .filter(Boolean)
                    .join(" · ")}
                  end={<Icon name="chevron_right" className="text-[15px]" />}
                />
              </Link>
            ))}
          </RowList>
        ) : null}

        {isPaid || closed ? <BookingHelp bookingId={booking.id} sos={SOS_STATUSES.includes(booking.status)} /> : null}

        {cancellable ? <CancelForm bookingId={booking.id} note={cancelNote} /> : null}

        {booking.status === "completed" || booking.status === "disputed" || absentDisputable ? (
          refund ? (
            <Panel>
              <div className="flex items-center gap-[11px]">
                <RowIcon icon="receipt_long" />
                <p className="min-w-0 flex-1 text-sm font-extrabold">
                  {fill(w.refundLine, {
                    status: w.refundStatus[refund.status as keyof typeof w.refundStatus] ?? refund.status,
                  })}
                </p>
                <span className="flex-none text-sm font-extrabold tabular-nums">
                  {formatLKR(refund.amount)}
                </span>
              </div>
            </Panel>
          ) : booking.status === "disputed" ? null : (
            <RefundForm bookingId={booking.id} fee={absentDisputable} />
          )
        ) : null}

        {booking.status === "completed" ? (
          review ? (
            <Panel title={w.yourReview}>
              <div className="mt-1.5 flex gap-0.5" aria-label={`${review.rating} / 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Icon
                    key={n}
                    name="star"
                    filled={n <= review.rating}
                    className={n <= review.rating ? "star-on" : "text-border-strong"}
                  />
                ))}
              </div>
              {review.comment ? (
                <p className="mt-2 text-sm text-muted-foreground">{review.comment}</p>
              ) : null}
              <p className="mt-2 text-xs font-bold text-muted-foreground">
                {new Date(review.visible_at).getTime() > nowMs()
                  ? fill(t.ratings.shownOn, { date: formatDate(review.visible_at, locale, { day: "numeric", month: "short" }) })
                  : fill(t.ratings.shownNow, { name: sellerName.split(" ")[0] || t.booking.requested.yourPro })}
              </p>
              {review.reply ? (
                <div className="mt-3 border-l-2 border-border-strong pl-3">
                  <p className="text-xs font-extrabold">{fill(t.ratings.replyFrom, { name: sellerName.split(" ")[0] })}</p>
                  <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]">{review.reply}</p>
                </div>
              ) : null}
            </Panel>
          ) : reviewOpen ? (
            <ReviewForm
              bookingId={booking.id}
              sellerName={sellerName.split(" ")[0] || t.booking.requested.yourPro}
              showsBy={reviewShowsBy}
            />
          ) : null
        ) : null}

        {booking.status === "completed" ? (
          <RemindMe
            bookingId={booking.id}
            service={booking.service?.title ?? t.booking.form.service}
            suggested={remindSuggested}
            reminder={reminder}
          />
        ) : null}
      </div>
    </div>
  );
}
