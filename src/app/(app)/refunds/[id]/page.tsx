import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Kicker, PriceRow, TicketCard, TicketCut, TicketField, TicketHead } from "@/app/(app)/booking/[id]/booking-ui";
import { ReceiptActions } from "@/app/(app)/bookings/[id]/receipt/receipt-actions";
import { listingArt, type ListingArtworkSource } from "@/lib/subcategory-art";
import { formatLKR } from "@/lib/pricing";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { isUuid } from "@/lib/server/guards";
import { TakeAsCredit } from "./take-credit";

/** Printing (Download PDF) keeps only the note, with its ink header in colour. */
const PRINT_CSS = `@media print {
  @page { margin: 12mm; }
  body * { visibility: hidden !important; }
  #sewa-refund, #sewa-refund * { visibility: visible !important; }
  #sewa-refund { position: absolute; left: 0; top: 0; width: 100%; max-width: 540px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

const BADGE: Record<string, "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  approved: "info",
  processing: "info",
  completed: "success",
  rejected: "danger",
};

export default async function RefundNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const t = await getDictionary();
  const locale = await getLocale();
  const r = t.booking.refundNote;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Only the person refunded can read it (row rules), and the filter says so too.
  const { data } = await supabase
    .from("refunds")
    .select("id, amount, credit_amount, status, kind, refund_method, sent_reference, sent_at, processed_at, created_at, booking_id")
    .eq("id", id)
    .eq("requester_id", user?.id ?? "")
    .maybeSingle();
  if (!data) notFound();
  const f = data as {
    id: string;
    amount: number;
    credit_amount: number;
    status: string;
    kind: string | null;
    refund_method: string | null;
    sent_reference: string | null;
    sent_at: string | null;
    processed_at: string | null;
    created_at: string;
    booking_id: string;
  };
  const { data: bk } = await supabase
    .from("bookings")
    .select("id, service:services(title, custom_subcategory, category:categories(name, slug), subcategory:subcategories(*))")
    .eq("id", f.booking_id)
    .maybeSingle();
  const service = (bk as unknown as { service: (ListingArtworkSource & { title?: string }) | null } | null)?.service ?? null;
  const title = service?.title ?? t.booking.form.service;

  const ref = `RF-${f.id.slice(0, 5).toUpperCase()}`;
  const bookingRef = `SW-${f.booking_id.slice(0, 5).toUpperCase()}`;
  const day = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "short", year: "numeric" });
  const sentAt = f.status === "completed" ? (f.sent_at ?? f.processed_at) : null;
  const amount = formatLKR(Number(f.amount));
  const why = f.kind ? (r.kinds as Record<string, string>)[f.kind] : null;
  const statusLabel = (r.statuses as Record<string, string>)[f.status] ?? f.status;
  const creditPart = Number(f.credit_amount ?? 0);
  const cardPart = Math.max(0, Number(f.amount) - creditPart);
  const c = t.credit;

  return (
    <div className="pb-24">
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">
        <AppHeader title={r.title} backHref={`/booking/${f.booking_id}`} />
      </div>
      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <TicketCard id="sewa-refund" textured>
          <TicketHead
            plain
            kicker={r.kicker}
            reference={ref}
            badge={<Badge variant={BADGE[f.status] ?? "info"}>{statusLabel}</Badge>}
            art={listingArt(service)}
            title={amount}
            sub={fill(r.forService, { service: title })}
          />
          <div className="p-4">
            <dl className="grid grid-cols-2 gap-2.5">
              <TicketField label={r.created} value={day(f.created_at)} />
              <TicketField label={r.sentOn} value={sentAt ? day(sentAt) : r.notYet} />
            </dl>
          </div>
          <TicketCut plain />
          <div className="p-4">
            <Kicker>{r.details}</Kicker>
            <div className="mt-1.5 text-sm">
              <PriceRow label={r.booking} value={`#${bookingRef}`} />
              {why ? <PriceRow label={r.why} value={why} /> : null}
              {creditPart > 0 && cardPart > 0 ? (
                <>
                  <PriceRow label={c.creditPartLabel} value={formatLKR(creditPart)} />
                  <PriceRow label={c.cardPart} value={formatLKR(cardPart)} />
                </>
              ) : (
                <PriceRow label={r.method} value={f.refund_method === "credit" ? r.methodCredit : r.methodOriginal} />
              )}
              {f.sent_reference ? <PriceRow label={r.reference} value={f.sent_reference} /> : null}
            </div>
            {creditPart > 0 && f.status !== "completed" ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-tint p-3 text-xs leading-relaxed text-brand-tint-foreground">
                <Icon name="wallet" className="mt-px flex-none text-[15px]" />
                {fill(c.creditPart, { amount: formatLKR(creditPart) })}
              </p>
            ) : null}
            {f.status !== "completed" && f.status !== "rejected" ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface-muted p-3 text-xs leading-relaxed text-muted-foreground">
                <Icon name="schedule" className="mt-px flex-none text-[15px]" />
                {r.pending}
              </p>
            ) : null}
            <p className="mt-3.5 text-center text-[11px] leading-relaxed text-muted-foreground">{r.keep}</p>
          </div>
        </TicketCard>
        {f.status === "approved" && cardPart > 0 ? <TakeAsCredit refundId={f.id} amount={cardPart} /> : null}
        <ReceiptActions
          bookingId=""
          canEmail={false}
          shareTitle={`${r.kicker} #${ref}`}
          shareText={fill(r.shareText, { ref: `#${ref}`, amount })}
        />
      </div>
    </div>
  );
}
