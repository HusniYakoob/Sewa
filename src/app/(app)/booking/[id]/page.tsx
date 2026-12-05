import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppHeader } from "@/components/nav/app-header";
import { Icon } from "@/components/ui/icon";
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

  return (
    <div className="pb-24">
      <AppHeader title={w.title} backHref="/bookings" />

      <div className="flex flex-col items-center px-6 pt-4">
        <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-brand">
          <Icon name={isPaid ? "check" : "schedule"} className="text-[32px] text-white" />
        </span>
        <h1 className="mt-4 text-[25px] font-extrabold tracking-tight">
          {paid || isPaid ? w.confirmed : w.almostThere}
        </h1>
        <p className="mt-1.5 text-center text-[13.5px] text-muted-foreground">
          {isPaid ? w.paidHeld : w.completePayment}
        </p>
      </div>

      {isPaid && booking.status !== "completed" ? (
        <div className="mx-[22px] mt-5 flex items-center justify-between rounded-2xl border-[1.5px] border-border bg-surface p-4">
          {[w.stepConfirmed, w.stepToday, w.stepComplete].map((step, i) => {
            const stepIndex = ["accepted", "arrived", "in_progress"].includes(booking.status)
              ? booking.status === "accepted"
                ? 0
                : 1
              : 2;
            const done = i <= stepIndex;
            return (
              <div key={step} className="flex flex-1 flex-col items-center gap-1.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                    done ? "bg-brand text-white" : "bg-surface-muted text-muted-foreground"
                  }`}
                >
                  {done ? <Icon name="check" className="text-base" /> : i + 1}
                </span>
                <span className="text-center text-[10.5px] font-bold text-muted-foreground">
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}

      {cancelled ? (
        <div className="mx-[22px] mt-4 flex items-center gap-2 rounded-2xl border border-warning/40 bg-surface p-3.5">
          <Icon name="info" className="text-warning" />
          <p className="text-sm font-semibold">{w.paymentCancelled}</p>
        </div>
      ) : null}

      {/* Ticket */}
      <div className="mx-[22px] mt-5">
        <div className="overflow-hidden rounded-t-[24px] bg-[linear-gradient(135deg,#834dfb,#6b2fe0)] dark:bg-[linear-gradient(135deg,#834dfb,#5b27c9)] relative p-5 text-white">
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-widest text-[#D9C9FF]">
                {w.sewaBooking}
              </p>
              <p className="mt-1 text-[17px] font-extrabold">#{ref}</p>
            </div>
            <span className="rounded-full bg-accent px-2.5 py-1 text-[10.5px] font-extrabold tracking-wide text-accent-foreground">
              {t.status[booking.status].toUpperCase()}
            </span>
          </div>
          <div className="relative mt-4 flex items-center gap-3">
            <span className="h-[50px] w-[50px] flex-none rounded-[15px] bg-white/25" />
            <div>
              <p className="text-[17px] font-extrabold tracking-tight">
                {booking.service?.title ?? t.booking.form.service}
              </p>
              <p className="mt-0.5 text-xs text-[#D9C9FF]">{w.nicVerified}</p>
            </div>
          </div>
        </div>

        <div className="bg-surface px-5 pb-2 pt-4">
          <div className="flex gap-2.5">
            <TicketField label={w.date} value={dateStr} />
            <TicketField label={w.time} value={timeStr} />
            <TicketField label={w.paid} value={formatLKR(booking.total_charged)} />
          </div>
          {booking.location ? (
            <div className="mt-3.5 flex items-center gap-2">
              <Icon name="location_on" filled className="text-[17px] text-brand-text" />
              <span className="text-[12.5px] font-semibold text-muted-foreground">
                {booking.location}
              </span>
            </div>
          ) : null}
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-tint px-3.5 py-3">
            <Icon name="lock" filled className="text-[17px] text-brand-text" />
            <span className="text-xs leading-snug">
              {w.fundsRelease.split("{pin}")[0]}
              <b>{w.endPinWord}</b>
              {w.fundsRelease.split("{pin}")[1]}
            </span>
          </div>
        </div>

        {/* Perforation */}
        <div className="relative h-7 bg-surface">
          <div className="absolute inset-x-4 top-1/2 border-t-2 border-dashed border-border" />
          <div className="absolute -left-[14px] top-0 h-7 w-7 rounded-full bg-background" />
          <div className="absolute -right-[14px] top-0 h-7 w-7 rounded-full bg-background" />
        </div>

        {/* PIN */}
        <div className="rounded-b-[24px] bg-surface px-5 pb-5 pt-1.5 shadow-[0_24px_40px_-24px_rgba(131,77,251,.5)]">
          {isPaid && pins ? (
            <>
              <div className="flex items-center gap-1.5">
                <Icon name="pin" filled className="text-[15px] text-brand-text" />
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-brand-text">
                  {w.startPin}
                </span>
              </div>
              <div className="mt-3 flex gap-2.5">
                {pins.start_pin.slice(0, 6).split("").map((d, i) => (
                  <span
                    key={i}
                    className="flex h-[52px] flex-1 items-center justify-center rounded-[14px] bg-muted text-2xl font-extrabold"
                  >
                    {d}
                  </span>
                ))}
              </div>
              <div className="mt-4">
                <RevealPin label={w.endPin} pin={pins.end_pin} />
              </div>
            </>
          ) : (
            <p className="py-2 text-center text-[13px] text-muted-foreground">
              {w.pinsLater}
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-col gap-2.5 px-[22px]">

        {cancellable ? <CancelForm bookingId={booking.id} note={cancelNote} /> : null}

        {booking.status === "completed" ? (
          refund ? (
            <div className="flex items-center gap-2 rounded-2xl bg-surface p-4 shadow-[0_6px_20px_-12px_rgba(131,77,251,.3)]">
              <Icon name="receipt_long" className="text-muted-foreground" />
              <p className="text-sm">
                {fill(w.refundLine, {
                  status: w.refundStatus[refund.status as keyof typeof w.refundStatus] ?? refund.status,
                })}{" "}
                · {formatLKR(refund.amount)}
              </p>
            </div>
          ) : (
            <RefundForm bookingId={booking.id} />
          )
        ) : null}

        {booking.status === "completed" ? (
          review ? (
            <div className="rounded-2xl bg-surface p-4 shadow-[0_6px_20px_-12px_rgba(131,77,251,.3)]">
              <p className="text-sm font-extrabold">{w.yourReview}</p>
              <div className="mt-1 flex gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Icon
                    key={n}
                    name="star"
                    filled={n <= review.rating}
                    className={n <= review.rating ? "text-[#EAB308]" : "text-muted-foreground"}
                  />
                ))}
              </div>
              {review.comment ? (
                <p className="mt-2 text-sm text-muted-foreground">{review.comment}</p>
              ) : null}
            </div>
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
    <div className="flex-1">
      <p className="text-[10.5px] font-extrabold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-extrabold tabular-nums">{value}</p>
    </div>
  );
}
