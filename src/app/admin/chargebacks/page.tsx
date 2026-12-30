import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/guards";
import { formatDay } from "@/lib/server/money";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { formatLKR } from "@/lib/pricing";
import { Labelled, Notice, PageTitle, SectionTitle, Table, field, rowButton, td, th } from "../ui";
import { bookingRef } from "../bookings/shared";
import { settleChargeback } from "./actions";

type Row = {
  id: string;
  order_id: string;
  kind: "booking" | "charge" | "plan" | "boost" | "unknown";
  booking_id: string | null;
  amount: number;
  payhere_payment_id: string | null;
  status: "open" | "won" | "lost_covered" | "lost_taken_back";
  note: string | null;
  taken_back: number;
  created_at: string;
  resolved_at: string | null;
  booking: { service: { title: string } | null; seller: { profile: { full_name: string | null } | null } | null } | null;
};

const KIND: Record<Row["kind"], string> = {
  booking: "Booking Payment",
  charge: "Extra or More Time",
  plan: "Seller Plan",
  boost: "Boost",
  unknown: "Not Matched",
};

const OUTCOME: Record<Exclude<Row["status"], "open">, { label: string; variant: "success" | "warning" | "danger" }> = {
  won: { label: "Won", variant: "success" },
  lost_covered: { label: "Lost, Sewa Covered", variant: "warning" },
  lost_taken_back: { label: "Lost, Taken Back", variant: "danger" },
};

/** Chargebacks: a card holder's bank took a payment back. Each is settled by hand. */
export default async function AdminChargebacksPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const ctx = await requireAdmin("chargebacks");
  if (!ctx) redirect("/home");

  const select =
    "id, order_id, kind, booking_id, amount, payhere_payment_id, status, note, taken_back, created_at, resolved_at, booking:bookings(service:services(title), seller:seller_profiles(profile:profiles(full_name)))";
  const [{ data: openData }, { data: doneData }] = await Promise.all([
    ctx.admin.from("chargebacks").select(select).eq("status", "open").order("created_at"),
    ctx.admin.from("chargebacks").select(select).neq("status", "open").order("resolved_at", { ascending: false }).limit(50),
  ]);
  const open = (openData ?? []) as unknown as Row[];
  const done = (doneData ?? []) as unknown as Row[];

  return (
    <div>
      <Notice msg={msg} />
      <PageTitle sub="When a card holder's bank takes a payment back, PayHere tells Sewa and the seller's earning for that job is held. Answer PayHere with the job's proof (PINs, photos, chat), then record the bank's decision here.">
        Chargebacks
      </PageTitle>

      <SectionTitle first>Open</SectionTitle>
      {open.length === 0 ? (
        <EmptyState icon="task_alt" title="No open chargebacks" />
      ) : (
        <div className="flex flex-col gap-3">
          {open.map((c) => (
            <Card key={c.id} className="p-[15px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="warning">{KIND[c.kind]}</Badge>
                    <span className="text-xs text-muted-foreground">Received {formatDay(c.created_at)}</span>
                  </div>
                  <p className="mt-1.5 font-extrabold">
                    {c.booking?.service?.title ?? `Order ${c.order_id}`}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {c.booking?.seller?.profile?.full_name ? `Seller ${c.booking.seller.profile.full_name} · ` : ""}
                    PayHere payment {c.payhere_payment_id ?? "not given"}
                  </p>
                  {c.booking_id ? (
                    <Link
                      href={`/admin/bookings/${c.booking_id}`}
                      className="mt-1.5 inline-flex items-center gap-1 text-sm font-extrabold underline underline-offset-2"
                    >
                      Booking {bookingRef(c.booking_id)} <Icon name="chevron_right" className="text-[15px]" />
                    </Link>
                  ) : null}
                </div>
                <span className="whitespace-nowrap text-[17px] font-extrabold tabular-nums">{formatLKR(Number(c.amount))}</span>
              </div>

              <form action={settleChargeback} className="mt-4 flex flex-wrap items-end gap-[9px] border-t border-border pt-4">
                <input type="hidden" name="id" value={c.id} />
                <Labelled label="Note for the record" className="sm:min-w-[280px] sm:flex-1">
                  <input
                    name="note"
                    required
                    minLength={5}
                    maxLength={1000}
                    placeholder="What the bank decided and why"
                    className={`${field} w-full`}
                  />
                </Labelled>
                <Button
                  size="sm"
                  type="submit"
                  name="outcome"
                  value="won"
                  className={rowButton}
                  confirm={{
                    level: 2,
                    title: "Mark as Won?",
                    body: "The bank decided for Sewa. The seller's earning is released and the seller is told.",
                    sureBody: "This settles the chargeback for good.",
                    confirmLabel: "Mark Won",
                  }}
                >
                  Won
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  type="submit"
                  name="outcome"
                  value="lost_covered"
                  className={rowButton}
                  confirm={{
                    level: 2,
                    title: "Lost, and Sewa Covers It?",
                    body: "The money went back to the card holder. Sewa takes the loss and the seller keeps their earning.",
                    sureBody: "This settles the chargeback for good.",
                    confirmLabel: "Sewa Covers It",
                  }}
                >
                  Lost, Sewa Covers
                </Button>
                {c.booking_id ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    type="submit"
                    name="outcome"
                    value="lost_taken_back"
                    className={rowButton}
                    confirm={{
                      level: 2,
                      tone: "danger",
                      title: "Take It Back From the Seller?",
                      body: `The seller's earning for this job is taken back, up to ${formatLKR(Number(c.amount))}. Use this when the job was not done as booked.`,
                      sureBody: "The seller is told and the amount comes off their balance.",
                      confirmLabel: "Take Back",
                    }}
                  >
                    Lost, Take Back
                  </Button>
                ) : null}
              </form>
            </Card>
          ))}
        </div>
      )}

      <SectionTitle>Settled</SectionTitle>
      {done.length === 0 ? (
        <EmptyState icon="history" title="Nothing settled yet" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Settled</th>
              <th className={th}>For</th>
              <th className={th}>Amount</th>
              <th className={th}>Outcome</th>
              <th className={th}>Note</th>
            </tr>
          </thead>
          <tbody>
            {done.map((c) => {
              const o = OUTCOME[c.status as Exclude<Row["status"], "open">];
              return (
                <tr key={c.id}>
                  <td className={`${td} whitespace-nowrap`}>{c.resolved_at ? formatDay(c.resolved_at) : ""}</td>
                  <td className={td}>
                    {c.booking_id ? (
                      <Link href={`/admin/bookings/${c.booking_id}`} className="font-bold underline underline-offset-2">
                        {c.booking?.service?.title ?? bookingRef(c.booking_id)}
                      </Link>
                    ) : (
                      <span className="font-bold">{KIND[c.kind]}</span>
                    )}
                  </td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    {formatLKR(Number(c.amount))}
                    {Number(c.taken_back) > 0 ? (
                      <span className="block text-xs text-muted-foreground">{formatLKR(Number(c.taken_back))} taken back</span>
                    ) : null}
                  </td>
                  <td className={td}>
                    <Badge variant={o.variant}>{o.label}</Badge>
                  </td>
                  <td className={`${td} text-muted-foreground`}>{c.note}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </div>
  );
}
