import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
import { Badge } from "@/components/ui/badge";
import { Kicker, Notice, Panel, PinBoxes, RowIcon, RowList, DetailRow, Timeline } from "./booking-ui";
import { getCurrentSellerProfile } from "@/lib/auth";
import { RevealPin } from "./reveal-pin";
import { SellerJob } from "./seller-job";
import { BookingRequestReview } from "./booking-request-review";
import { ReviewForm } from "./review-form";
import { CancelForm } from "./cancel-form";
import { RefundForm } from "./refund-form";
import { formatLKR, cancellationFee } from "@/lib/pricing";
import type { BookingStatus } from "@/lib/supabase/types";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ paid?: string; cancelled?: string }>;
}) {
  const { id } = await params;
  const { paid, cancelled } = await searchParams;
  const t = await getDictionary();
  const w = t.booking.detail;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, total_charged, seller_net, seller_commission, scheduled_at, duration_hours, location, notes, buyer_id, seller_id, service_id, seller_approved_at, paid_at, started_at, arrived_at, package:service_packages(name), service:services(title)",
    )
    .eq("id", id)
    .maybeSingle();

  const booking = data as unknown as {
    id: string;
    status: BookingStatus;
    total_charged: number;
    seller_net: number;
    seller_commission: number;
    scheduled_at: string;
    duration_hours: number;
    location: string | null;
    notes: string | null;
    buyer_id: string;
    seller_id: string;
    service_id: string;
    seller_approved_at: string | null;
    paid_at: string | null;
    started_at: string | null;
    arrived_at: string | null;
    package: { name: string } | null;
    service: { title: string } | null;
    buyer: { full_name: string; phone: string | null; created_at: string } | null;
  } | null;

  if (!booking) notFound();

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

    if (booking.status === "pending" && !booking.seller_approved_at) {
      return (
        <BookingRequestReview
          bookingId={booking.id}
          buyerName={booking.buyer?.full_name ?? w.newCustomer}
          buyerSince={booking.buyer?.created_at ?? null}
          serviceTitle={booking.service?.title ?? t.booking.form.service}
          packageName={booking.package?.name ?? null}
          scheduledAt={booking.scheduled_at}
          durationHours={booking.duration_hours}
          location={booking.location}
          totalCharged={Number(booking.total_charged)}
          sellerCommission={Number(booking.seller_commission)}
          sellerNet={Number(booking.seller_net)}
          planLabel={planLabel}
        />
      );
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

    return (
      <SellerJob
        bookingId={booking.id}
        status={booking.status}
        sellerApprovedAt={booking.seller_approved_at}
        title={booking.service?.title ?? t.booking.form.service}
        scheduledAt={booking.scheduled_at}
        startedAt={booking.started_at}
        location={booking.location}
        notes={booking.notes}
        totalCharged={Number(booking.total_charged)}
        sellerCommission={Number(booking.seller_commission)}
        sellerNet={Number(booking.seller_net)}
        buyerName={booking.buyer?.full_name ?? w.customer}
        buyerPhone={booking.buyer?.phone ?? null}
        review={review}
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
    .select("rating, comment")
    .eq("booking_id", id)
    .maybeSingle();
  const review = reviewRow as { rating: number; comment: string | null } | null;

  const { data: refundRow } = await supabase
    .from("refunds")
    .select("status, amount")
    .eq("booking_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const refund = refundRow as { status: string; amount: number } | null;

  const isPaid = Boolean(booking.paid_at) && !["pending", "cancelled", "declined"].includes(booking.status);
  const cancellable = ["pending", "accepted", "arrived"].includes(booking.status);
  const buyerFee = cancellationFee(booking.total_charged, new Date(booking.scheduled_at).getTime(), {
    arrived: booking.status === "arrived",
    bySeller: false,
  });
  const cancelNote =
    buyerFee > 0
      ? fill(w.cancelFeeNote, {
          fee: formatLKR(buyerFee),
          refund: formatLKR(booking.total_charged - buyerFee),
        })
      : w.fullRefundNote;
  const tag = dateTag(await getLocale());

  const sched = new Date(booking.scheduled_at);
  const dateStr = sched.toLocaleDateString(tag, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeStr = sched.toLocaleTimeString(tag, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const ref = `SW-${id.slice(0, 5).toUpperCase()}`;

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

  return (
    <div className="pb-24">
      <AppHeader
        title={paid || isPaid ? w.confirmed : w.almostThere}
        subtitle={isPaid ? w.paidHeld : w.completePayment}
        backHref="/bookings"
      />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        {cancelled ? (
          <Notice tone="warning" icon="info">
            {w.paymentCancelled}
          </Notice>
        ) : null}

        {/* Ticket: booking summary and PINs in one flat card. */}
        <section className="rounded-xl border border-border bg-surface">
          <div className="p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Kicker>{w.sewaBooking}</Kicker>
                <p className="mt-0.5 text-[15px] font-extrabold tabular-nums">#{ref}</p>
              </div>
              <Badge variant={statusVariant[booking.status]}>{t.status[booking.status]}</Badge>
            </div>
            <div className="mt-3 flex items-center gap-[11px]">
              <RowIcon icon="home_repair_service" />
              <div className="min-w-0">
                <h2 className="text-[17px] tracking-tight">
                  {booking.service?.title ?? t.booking.form.service}
                </h2>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                  <Icon name="verified" className="text-sm" />
                  {w.nicVerified}
                </p>
              </div>
            </div>

            <dl className="mt-3.5 grid grid-cols-3 gap-2.5 border-t border-border pt-3">
              <TicketField label={w.date} value={dateStr} />
              <TicketField label={w.time} value={timeStr} />
              <TicketField label={w.paid} value={formatLKR(booking.total_charged)} />
            </dl>
            {booking.location ? (
              <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <Icon name="location_on" className="flex-none text-base" />
                {booking.location}
              </p>
            ) : null}
            <Notice icon="lock" className="mt-3">
              {fundsBefore}
              <b className="text-foreground">{w.endPinWord}</b>
              {fundsAfter}
            </Notice>
          </div>

          <div className="border-t border-dashed border-border-strong p-3.5">
            {isPaid && pins ? (
              <>
                <Kicker>{w.startPin}</Kicker>
                <PinBoxes pin={pins.start_pin} className="mt-2.5" />
                <div className="mt-3.5">
                  <RevealPin label={w.endPin} pin={pins.end_pin} />
                </div>
              </>
            ) : (
              <p className="py-1 text-center text-[13px] text-muted-foreground">{w.pinsLater}</p>
            )}
          </div>
        </section>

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

        {cancellable ? <CancelForm bookingId={booking.id} note={cancelNote} /> : null}

        {booking.status === "completed" ? (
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
          ) : (
            <RefundForm bookingId={booking.id} />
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
                    className={n <= review.rating ? "text-foreground" : "text-border-strong"}
                  />
                ))}
              </div>
              {review.comment ? (
                <p className="mt-2 text-sm text-muted-foreground">{review.comment}</p>
              ) : null}
            </Panel>
          ) : (
            <ReviewForm
              bookingId={booking.id}
              sellerId={booking.seller_id}
              serviceId={booking.service_id}
            />
          )
        ) : null}
      </div>
    </div>
  );
}

function TicketField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-extrabold uppercase tracking-[.03em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}
