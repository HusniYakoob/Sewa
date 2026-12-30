import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { notFound, redirect } from "next/navigation";
import { ReasonPicker } from "@/app/admin/reason-picker";
import { BOOKING_CANCEL, BOOKING_DONE, BOOKING_NOTE } from "@/app/admin/reasons";
import { requireAdmin, isUuid } from "@/lib/server/guards";
import { Card } from "@/components/ui/card";
import { mapsLink, metresBetween } from "@/lib/geo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatLKR } from "@/lib/pricing";
import { formatDateTime, formatTime } from "@/i18n/format";
import type { BookingStatus } from "@/lib/supabase/types";
import {
  CardHeading,
  Labelled,
  Notice,
  PageTitle,
  SectionTitle,
  field,
  rowButton,
} from "../../ui";
import {
  ACTOR,
  ALERT,
  EVENT,
  OUTCOME,
  REFUND_KIND,
  STATUS,
  bookingRef,
  nowMs,
  stuckReason,
  type WatchedBooking,
} from "../shared";
import { bookingMoney } from "@/lib/booking-money";
import { adminAddNote, adminCancelBooking, adminCompleteBooking, adminProviderNoShow } from "../actions";

type PinRow = {
  start_pin_verified_at: string | null;
  start_pin_lat: number | null;
  start_pin_lng: number | null;
  start_pin_accuracy: number | null;
  end_pin_verified_at: string | null;
  end_pin_lat: number | null;
  end_pin_lng: number | null;
  end_pin_accuracy: number | null;
};

type Booking = WatchedBooking & {
  id: string;
  buyer_id: string;
  seller_id: string;
  location: string | null;
  location_lat: number | null;
  location_lng: number | null;
  notes: string | null;
  on_way_eta: string | null;
  total_charged: number | string;
  service_amount: number | string;
  buyer_fee: number | string;
  seller_commission: number | string;
  seller_net: number | string;
  price_unit: "job" | "hour";
  hourly_rate: number | string | null;
  min_hours: number | string | null;
  paid_hours: number | string | null;
  billed_hours: number | string | null;
  worked_minutes: number | null;
  final_service_amount: number | string | null;
  final_seller_net: number | string | null;
  unused_refund: number | string | null;
  cancellation_fee: number | string | null;
  cancel_reason: string | null;
  outcome: string | null;
  late_reported_at: string | null;
  reschedule_proposed_at: string | null;
  created_at: string;
  service: { title: string } | null;
};

type EventRow = { id: number; actor: string; kind: string; data: Record<string, unknown>; created_at: string };
type Person = { id: string; full_name: string | null; email: string | null; phone: string | null };

const when = (at: string) => formatDateTime(at, "en", { day: "numeric", month: "short", year: "numeric" });

/** One line of detail under a timeline event, from what the database logged. */
function eventDetail(e: EventRow): string | null {
  const d = e.data ?? {};
  const parts: string[] = [];
  if (typeof d.outcome === "string" && OUTCOME[d.outcome]) parts.push(OUTCOME[d.outcome]);
  if (typeof d.reason === "string") parts.push(e.kind === "alert" ? (ALERT[d.reason] ?? d.reason) : d.reason);
  if (d.fee != null) parts.push(`fee ${formatLKR(Number(d.fee))}`);
  if (e.kind.startsWith("charge_")) {
    if (d.kind === "time" && d.hours != null) parts.push(`more time, ${Number(d.hours)} h`);
    if (typeof d.title === "string") parts.push(d.title);
  }
  if (e.kind === "billed") {
    if (d.minutes != null) parts.push(`worked ${Number(d.minutes)} min`);
    if (d.paid_hours != null) parts.push(`paid for ${Number(d.paid_hours)} h`);
    if (d.hours != null) parts.push(`charged ${Number(d.hours)} h`);
    if (d.refund != null) parts.push(`${formatLKR(Number(d.refund))} returned`);
  }
  if (d.total != null && (e.kind === "paid" || e.kind.startsWith("charge_"))) parts.push(formatLKR(Number(d.total)));
  if (typeof d.eta === "string") parts.push(`expects to arrive by ${formatTime(d.eta, "en")}`);
  if (typeof d.to === "string") parts.push(`to ${when(d.to)}`);
  if (typeof d.note === "string") parts.push(`"${d.note}"`);
  if (typeof d.text === "string") parts.push(d.text);
  return parts.length ? parts.join(" · ") : null;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[13px] font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export default async function AdminBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ msg?: string }>;
}) {
  const { id } = await params;
  const { msg } = await searchParams;
  const ctx = await requireAdmin("bookings");
  if (!ctx) redirect("/home");
  if (!isUuid(id)) notFound();

  const { data } = await ctx.admin
    .from("bookings")
    .select(
      "id, status, scheduled_at, duration_hours, paid_at, arrived_at, started_at, late_eta_at, late_reported_at, on_way_eta, request_expires_at, reschedule_proposed_at, buyer_id, seller_id, location, location_lat, location_lng, notes, total_charged, service_amount, buyer_fee, seller_commission, seller_net, price_unit, hourly_rate, min_hours, paid_hours, billed_hours, worked_minutes, final_service_amount, final_seller_net, unused_refund, cancellation_fee, cancel_reason, outcome, created_at, service:services(title)",
    )
    .eq("id", id)
    .maybeSingle();
  const b = data as unknown as Booking | null;
  if (!b) notFound();
  // The pair's chat (one per customer and provider).
  const { data: chatRows } = await ctx.admin
    .from("conversations")
    .select("id")
    .eq("buyer_id", b.buyer_id)
    .eq("seller_id", b.seller_id)
    .limit(1);
  const chatId = ((chatRows ?? []) as { id: string }[])[0]?.id ?? null;

  // Before and after photos from the job, through links that expire in an hour.
  const { data: photoRows } = await ctx.admin
    .from("booking_photos")
    .select("id, stage, path")
    .eq("booking_id", id)
    .order("created_at");
  const photoList = (photoRows ?? []) as { id: string; stage: "before" | "after"; path: string }[];
  const { data: photoLinks } = photoList.length
    ? await ctx.admin.storage.from("job-photos").createSignedUrls(
        photoList.map((p) => p.path),
        3600,
      )
    : { data: [] };
  const photos = photoList.map((p, i) => ({ ...p, url: photoLinks?.[i]?.signedUrl ?? "" })).filter((p) => p.url);

  const [{ data: sp }, { data: events }, { data: refunds }, { data: wallet }, { data: payment }, { data: chargeRows }, { data: pinRow }] = await Promise.all([
    ctx.admin.from("seller_profiles").select("user_id").eq("id", b.seller_id).maybeSingle(),
    ctx.admin
      .from("booking_events")
      .select("id, actor, kind, data, created_at")
      .eq("booking_id", id)
      .order("created_at")
      .order("id"),
    ctx.admin.from("refunds").select("id, kind, amount, status, created_at").eq("booking_id", id).order("created_at"),
    ctx.admin
      .from("wallet_entries")
      .select("id, type, amount, status, available_at, note")
      .eq("booking_id", id)
      .order("created_at"),
    ctx.admin
      .from("payments")
      .select("payhere_payment_id, escrow_status, payment_method")
      .eq("booking_id", id)
      .eq("status", "succeeded")
      .is("charge_id", null)
      .maybeSingle(),
    ctx.admin
      .from("booking_charges")
      .select("id, kind, title, hours, service_amount, total, seller_net, status, requested_at")
      .eq("booking_id", id)
      .order("requested_at"),
    ctx.admin
      .from("booking_pins")
      .select("start_pin_verified_at, start_pin_lat, start_pin_lng, start_pin_accuracy, end_pin_verified_at, end_pin_lat, end_pin_lng, end_pin_accuracy")
      .eq("booking_id", id)
      .maybeSingle(),
  ]);
  const pins = pinRow as PinRow | null;
  const home = b.location_lat != null && b.location_lng != null ? { lat: b.location_lat, lng: b.location_lng } : null;
  const pinSpots = (["start", "end"] as const).flatMap((which) => {
    const at = pins?.[`${which}_pin_verified_at`];
    if (!at) return [];
    const lat = pins?.[`${which}_pin_lat`];
    const lng = pins?.[`${which}_pin_lng`];
    const spot = lat != null && lng != null ? { lat, lng, accuracy: pins?.[`${which}_pin_accuracy`] ?? null } : null;
    return [{ which, at, spot, away: spot && home ? metresBetween(spot, home) : null }];
  });
  const charges = (chargeRows ?? []) as {
    id: string;
    kind: "time" | "extra";
    title: string | null;
    hours: number | null;
    service_amount: number;
    total: number;
    seller_net: number;
    status: string;
    requested_at: string;
  }[];
  const paidCharges = charges.filter((c) => c.status === "paid");
  const hourly = b.price_unit === "hour";
  const sellerUserId = (sp as { user_id: string } | null)?.user_id ?? null;
  const { data: people } = await ctx.admin
    .from("profiles")
    .select("id, full_name, email, phone")
    .in("id", [b.buyer_id, sellerUserId].filter(Boolean) as string[]);
  const byId = new Map(((people ?? []) as Person[]).map((p) => [p.id, p]));
  const buyer = byId.get(b.buyer_id);
  const seller = sellerUserId ? byId.get(sellerUserId) : undefined;

  const status = b.status as BookingStatus;
  const live = ["pending", "accepted", "arrived", "in_progress"].includes(status);
  const canComplete = ["accepted", "arrived", "in_progress"].includes(status) && !!b.paid_at;
  const canNoShow = status === "accepted" && !b.arrived_at;
  const why = stuckReason(b, nowMs());
  const money = bookingMoney(
    { service_amount: Number(b.service_amount), buyer_fee: Number(b.buyer_fee), total_charged: Number(b.total_charged), unused_refund: Number(b.unused_refund ?? 0) },
    paidCharges,
  );
  // Once done, the work is what was charged (hours billed and extras); before,
  // the booking and the extras paid so far. The fee is the rest of what was paid.
  const servicePrice =
    b.final_service_amount !== null ? Number(b.final_service_amount) : money.service;
  const customerFee = Math.round((money.total - servicePrice) * 100) / 100;
  const sellerGets =
    b.final_seller_net !== null
      ? Number(b.final_seller_net)
      : Number(b.seller_net) + paidCharges.reduce((n, c) => n + Number(c.seller_net), 0);
  const timeline = (events ?? []) as EventRow[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle back={{ href: "/admin/bookings", label: "All Bookings" }} sub={b.service?.title ?? "Service"}>
        {bookingRef(b.id)}
      </PageTitle>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
        {b.outcome && OUTCOME[b.outcome] ? <Badge variant="neutral">{OUTCOME[b.outcome]}</Badge> : null}
        {b.late_reported_at ? <Badge variant="warning">Provider said late</Badge> : null}
        {b.reschedule_proposed_at ? <Badge variant="info">New time asked for</Badge> : null}
      </div>
      {why ? (
        <p className="mb-5 rounded-xl border border-warning-bg bg-warning-bg px-3.5 py-3 text-[13px] font-bold text-warning">
          {why}
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <Card className="p-[15px]">
          <CardHeading>People</CardHeading>
          <dl className="mt-3 grid gap-3">
            <Fact label="Customer">
              {buyer?.full_name || "No name"}
              <span className="block text-xs font-medium text-muted-foreground">
                {[buyer?.phone, buyer?.email].filter(Boolean).join(" · ") || "No contact"}
              </span>
            </Fact>
            <Fact label="Provider">
              {seller?.full_name || "No name"}
              <span className="block text-xs font-medium text-muted-foreground">
                {[seller?.phone, seller?.email].filter(Boolean).join(" · ") || "No contact"}
              </span>
            </Fact>
          </dl>
        </Card>
        <Card className="p-[15px]">
          <CardHeading>Job</CardHeading>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <Fact label="Booked For">{when(b.scheduled_at)}</Fact>
            <Fact label="Length">{Number(b.duration_hours)} {Number(b.duration_hours) === 1 ? "hour" : "hours"}</Fact>
            {hourly ? (
              <>
                <Fact label="Charged By">
                  The hour, {formatLKR(Number(b.hourly_rate))}
                  <span className="block text-xs font-medium text-muted-foreground">
                    Shortest booking {Number(b.min_hours)} hours
                  </span>
                </Fact>
                <Fact label="Hours">
                  {Number(b.paid_hours ?? 0)} paid for
                  {b.billed_hours !== null ? (
                    <span className="block text-xs font-medium text-muted-foreground">
                      {Number(b.billed_hours)} charged
                      {b.worked_minutes !== null ? `, ${b.worked_minutes} minutes worked` : ""}
                    </span>
                  ) : null}
                </Fact>
              </>
            ) : null}
            <Fact label="Made">{when(b.created_at)}</Fact>
            <Fact label="Paid">{b.paid_at ? when(b.paid_at) : "Not paid"}</Fact>
            <div className="col-span-2">
              <Fact label="Address">{b.location || "Not given"}</Fact>
            </div>
            {b.notes ? (
              <div className="col-span-2">
                <Fact label="Customer's Note">{b.notes}</Fact>
              </div>
            ) : null}
            {b.on_way_eta ? <Fact label="On the Way, Expected">{formatTime(b.on_way_eta, "en")}</Fact> : null}
          </dl>
        </Card>
        <Card className="p-[15px]">
          <CardHeading>Money</CardHeading>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <Fact label="Customer Paid">{formatLKR(money.total)}</Fact>
            <Fact label="Service Price">{formatLKR(servicePrice)}</Fact>
            <Fact label="Service Fee (Customer)">{formatLKR(customerFee)}</Fact>
            <Fact label="Commission (Provider)">{formatLKR(Math.round((servicePrice - sellerGets) * 100) / 100)}</Fact>
            <Fact label="Provider Gets">{formatLKR(sellerGets)}</Fact>
            {money.refund > 0 ? <Fact label="Unused Hours Returned">{formatLKR(money.refund)}</Fact> : null}
            {Number(b.cancellation_fee ?? 0) > 0 ? (
              <Fact label="Kept on Cancelling">{formatLKR(Number(b.cancellation_fee))}</Fact>
            ) : null}
          </dl>
        </Card>
        <Card className="p-[15px]">
          <CardHeading>Payment</CardHeading>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <Fact label="PayHere Payment">{payment?.payhere_payment_id ?? "None"}</Fact>
            <Fact label="Held Money">
              <span className="capitalize">{payment?.escrow_status ?? "None"}</span>
            </Fact>
            {b.cancel_reason ? (
              <div className="col-span-2">
                <Fact label="Reason for Cancelling">{b.cancel_reason}</Fact>
              </div>
            ) : null}
          </dl>
        </Card>
      </div>

      {photos.length > 0 ? (
        <Card className="mt-4 p-[15px]">
          <CardHeading sub="Taken by the provider on the job. Only the customer, the provider and the console can see them.">
            Before and After Photos
          </CardHeading>
          {(["before", "after"] as const).map((stage) =>
            photos.some((p) => p.stage === stage) ? (
              <div key={stage} className="mt-3">
                <p className="text-[13px] font-extrabold">{stage === "before" ? "Before" : "After"}</p>
                <ul className="mt-1.5 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {photos
                    .filter((p) => p.stage === stage)
                    .map((p, i) => (
                      <li key={p.id} className="aspect-square overflow-hidden rounded-lg bg-surface-muted">
                        <a href={p.url} target="_blank" rel="noreferrer" className="block h-full w-full">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.url} alt={`${stage === "before" ? "Before" : "After"} photo ${i + 1}`} className="h-full w-full object-cover" />
                        </a>
                      </li>
                    ))}
                </ul>
              </div>
            ) : null,
          )}
        </Card>
      ) : null}

      {charges.length > 0 ? (
        <>
          <SectionTitle>More Time and Extras</SectionTitle>
          <ul className="flex flex-col">
            {charges.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-[13px]">
                <span className="min-w-0">
                  <span className="block font-extrabold [overflow-wrap:anywhere]">
                    {c.kind === "time" ? `More time, ${Number(c.hours)} ${Number(c.hours) === 1 ? "hour" : "hours"}` : c.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    <span className="capitalize">{c.status}</span> · asked {when(c.requested_at)} · provider gets{" "}
                    {formatLKR(Number(c.seller_net))}
                  </span>
                </span>
                <span
                  className={`whitespace-nowrap font-extrabold tabular-nums ${c.status === "paid" ? "" : "text-muted-foreground line-through"}`}
                >
                  {formatLKR(Number(c.total))}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {chatId ? (
        <Link
          href={`/admin/chats/${chatId}`}
          className="mt-6 flex min-h-[55px] items-center gap-[11px] rounded-xl border border-border bg-surface px-3.5 py-2.5 hover:bg-formula"
        >
          <span className="flex h-[37px] w-[37px] flex-none items-center justify-center rounded-lg bg-surface-muted">
            <Icon name="chat" className="text-[17px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">Open the Chat</span>
            <span className="block text-xs text-muted-foreground">Asks for a reason, which goes in the log</span>
          </span>
          <Icon name="chevron_right" className="text-[17px]" />
        </Link>
      ) : null}

      {pinSpots.length ? (
        <>
          <SectionTitle>Where the PINs Were Entered</SectionTitle>
          <p className="-mt-1 mb-3 max-w-2xl text-[13px] text-muted-foreground">
            The provider&apos;s phone shares its location when the PIN is entered, if allowed. Use it when a customer says the provider did not come.
          </p>
          <Card className="divide-y divide-border">
            {pinSpots.map((p) => (
              <div key={p.which} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-[15px] py-3 text-sm">
                <span className="min-w-[110px] font-extrabold">{p.which === "start" ? "Start PIN" : "End PIN"}</span>
                <span className="text-muted-foreground">{when(p.at)}</span>
                {p.spot ? (
                  <>
                    <span>
                      {p.away != null ? `${p.away < 1000 ? `${p.away} m` : `${(p.away / 1000).toFixed(1)} km`} from the customer's pin` : "Customer did not pin the address"}
                      {p.spot.accuracy != null ? <span className="text-muted-foreground"> · within {p.spot.accuracy} m</span> : null}
                    </span>
                    <a href={mapsLink(p.spot.lat, p.spot.lng)} target="_blank" rel="noreferrer" className="font-extrabold underline underline-offset-2">
                      Open in Maps
                    </a>
                  </>
                ) : (
                  <span className="text-muted-foreground">No location shared</span>
                )}
              </div>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>Timeline</SectionTitle>
      {timeline.length === 0 ? (
        <EmptyState icon="event_busy" title="Nothing logged yet" />
      ) : (
        <ol className="relative ml-2 border-l border-border pl-5">
          {timeline.map((e) => {
            const detail = eventDetail(e);
            return (
              <li key={e.id} className="relative pb-4 last:pb-0">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-background ${
                    e.kind === "alert" ? "bg-pending" : e.kind === "note" ? "bg-info" : "bg-foreground"
                  }`}
                />
                <p className="text-[13px] font-extrabold">
                  {EVENT[e.kind] ?? e.kind.replace(/_/g, " ")}
                  <span className="font-semibold text-muted-foreground"> · {ACTOR[e.actor] ?? e.actor}</span>
                </p>
                <p className="text-xs text-muted-foreground">{when(e.created_at)}</p>
                {detail ? <p className="mt-0.5 text-xs [overflow-wrap:anywhere]">{detail}</p> : null}
              </li>
            );
          })}
        </ol>
      )}

      <SectionTitle>Refunds and Earnings</SectionTitle>
      {(refunds ?? []).length === 0 && (wallet ?? []).length === 0 ? (
        <EmptyState icon="receipt_long" title="No refunds or earnings yet" />
      ) : (
        <ul className="flex flex-col">
          {((refunds ?? []) as { id: string; kind: string; amount: number; status: string; created_at: string }[]).map(
            (r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-[13px]">
                <span>
                  <span className="font-extrabold">Refund to customer</span>
                  <span className="block text-xs text-muted-foreground">
                    {REFUND_KIND[r.kind] ?? r.kind} · <span className="capitalize">{r.status}</span> · {when(r.created_at)}
                  </span>
                </span>
                <span className="whitespace-nowrap font-extrabold tabular-nums">{formatLKR(Number(r.amount))}</span>
              </li>
            ),
          )}
          {(
            (wallet ?? []) as {
              id: string;
              type: string;
              amount: number;
              status: string;
              available_at: string | null;
              note: string | null;
            }[]
          ).map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-3 border-b border-border py-2.5 text-[13px]">
              <span>
                <span className="font-extrabold">
                  {w.type === "earning" ? "Provider earning" : w.type === "refund_clawback" ? "Taken back from provider" : w.type}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {[w.note, w.status, w.available_at ? `free ${when(w.available_at)}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="whitespace-nowrap font-extrabold tabular-nums">{formatLKR(Number(w.amount))}</span>
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>Actions</SectionTitle>
      <div className="grid gap-3 md:grid-cols-2">
        {canComplete ? (
          <Card className="p-[15px]">
            <CardHeading sub="Releases the payment. The provider's share is held for 72 hours, and the customer can still report a problem.">
              Mark Done
            </CardHeading>
            <form action={adminCompleteBooking} className="mt-3 flex flex-wrap items-end gap-[9px]">
              <input type="hidden" name="booking_id" value={b.id} />
              <ReasonPicker name="note" reasons={BOOKING_DONE} label="Why it is done (optional)" placeholder="Or type why it is done (optional)" />
              <Button
                size="sm"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "DONE",
                  title: "Mark This Job Done?",
                  body: "The payment is released. The provider's share is held for 72 hours, and the customer can still report a problem.",
                  sureBody: "Both are told the job is done. This cannot be undone from the console.",
                  confirmLabel: "Mark Done",
                }}
              >
                Mark Done
              </Button>
            </form>
          </Card>
        ) : null}

        {canNoShow ? (
          <Card className="p-[15px]">
            <CardHeading sub="Full refund to the customer and a strike for the provider.">Provider Did Not Come</CardHeading>
            <form action={adminProviderNoShow} className="mt-3 flex flex-wrap items-end gap-[9px]">
              <input type="hidden" name="booking_id" value={b.id} />
              <Button
                size="sm"
                variant="destructive"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "NOSHOW",
                  tone: "danger",
                  title: "Close as Provider Did Not Come?",
                  body: "The customer gets a full refund and the provider gets a strike. Three strikes in 90 days pause a seller.",
                  sureBody: "Both are told. Make sure you have checked with the provider first.",
                  confirmLabel: "Close as No-Show",
                }}
              >
                Close as No-Show
              </Button>
            </form>
          </Card>
        ) : null}

        {live ? (
          <Card className="p-[15px] md:col-span-2">
            <CardHeading sub="Choose how much goes back to the customer. Anything kept is shared like a normal job. Both see the reason.">
              Cancel With Refund
            </CardHeading>
            <form action={adminCancelBooking} className="mt-3 flex flex-wrap items-end gap-[9px]">
              <input type="hidden" name="booking_id" value={b.id} />
              <Labelled label="Refund (LKR)">
                <input
                  name="refund"
                  inputMode="decimal"
                  required
                  defaultValue={b.paid_at ? money.total.toFixed(2) : "0.00"}
                  aria-label="Refund to the customer in LKR"
                  className={`${field} w-full sm:w-36 tabular-nums`}
                />
              </Labelled>
              <ReasonPicker reasons={BOOKING_CANCEL} required label="Reason, shown to both" placeholder="Or type the reason (shown to both)" />
              <label className="flex min-h-11 items-center gap-2 text-[13px] font-bold">
                <input type="checkbox" name="strike" className="h-5 w-5 flex-none accent-[var(--control)]" />
                Give the provider a strike
              </label>
              <Button
                size="sm"
                variant="destructive"
                type="submit"
                className={rowButton}
                confirm={{
                  level: 3,
                  word: "CANCEL",
                  tone: "danger",
                  title: "Cancel This Booking?",
                  body: "The refund in the box goes back to the customer, and anything kept is shared like a normal job. Both see the reason.",
                  sureBody: "The booking ends for good. Check the refund amount and the strike box once more.",
                  confirmLabel: "Cancel Booking",
                }}
              >
                Cancel Booking
              </Button>
            </form>
          </Card>
        ) : null}

        <Card className="p-[15px] md:col-span-2">
          <CardHeading sub="Only admins see notes. They go on the timeline and in the log.">Add a Note</CardHeading>
          <form action={adminAddNote} className="mt-3 flex flex-wrap items-end gap-[9px]">
            <input type="hidden" name="booking_id" value={b.id} />
            <ReasonPicker name="note" reasons={BOOKING_NOTE} required label="Note" placeholder="Or type a note" />
            <Button
              size="sm"
              variant="secondary"
              type="submit"
              className={rowButton}
              confirm={{
                title: "Add This Note?",
                body: "It goes on the booking timeline and in the log. Notes cannot be edited or removed.",
                confirmLabel: "Add Note",
              }}
            >
              Add Note
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
