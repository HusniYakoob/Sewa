import { notFound } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { Kicker, PriceRow, TicketCard, TicketCut, TicketField, TicketHead } from "@/app/(app)/booking/[id]/booking-ui";
import { ReceiptActions } from "@/app/(app)/bookings/[id]/receipt/receipt-actions";
import { formatLKR } from "@/lib/pricing";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";
import { isUuid } from "@/lib/server/guards";

/** Printing (Download PDF) keeps only the slip, with its ink header in colour. */
const PRINT_CSS = `@media print {
  @page { margin: 12mm; }
  body * { visibility: hidden !important; }
  #sewa-slip, #sewa-slip * { visibility: visible !important; }
  #sewa-slip { position: absolute; left: 0; top: 0; width: 100%; max-width: 540px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

const BADGE: Record<string, "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  approved: "info",
  processing: "info",
  completed: "success",
  failed: "danger",
};

export default async function PayoutSlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const t = await getDictionary();
  const locale = await getLocale();
  const s = t.seller.slip;
  const e = t.seller.earnings;
  const seller = await getCurrentSellerProfile();
  if (!seller) notFound();
  const supabase = await createClient();
  // Sellers can only read their own payouts (row rules), and the filter says so too.
  const { data } = await supabase
    .from("payouts")
    .select("id, amount, status, bank_account_name, bank_account_number, bank_name, bank_branch, bank_reference, requested_at, processed_at, failure_reason")
    .eq("id", id)
    .eq("seller_id", seller.id)
    .maybeSingle();
  if (!data) notFound();
  const p = data as {
    id: string;
    amount: number;
    status: string;
    bank_account_name: string | null;
    bank_account_number: string | null;
    bank_name: string | null;
    bank_branch: string | null;
    bank_reference: string | null;
    requested_at: string;
    processed_at: string | null;
    failure_reason: string | null;
  };
  const statusLabel: Record<string, string> = {
    pending: e.payoutPending,
    approved: e.payoutApproved,
    processing: e.payoutProcessing,
    completed: e.payoutCompleted,
    failed: e.payoutFailed,
  };
  const ref = `PO-${p.id.slice(0, 5).toUpperCase()}`;
  const last4 = (p.bank_account_number ?? "").slice(-4);
  const day = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "short", year: "numeric" });
  const paid = p.status === "completed" && p.processed_at;
  const amount = formatLKR(Number(p.amount));

  return (
    <div className="pb-24">
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">
        <AppHeader title={s.title} backHref="/earnings" backLabel={e.title} />
      </div>
      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <TicketCard id="sewa-slip" textured>
          <TicketHead
            plain
            kicker={s.kicker}
            reference={ref}
            badge={<Badge variant={BADGE[p.status] ?? "info"}>{statusLabel[p.status] ?? p.status}</Badge>}
            art={null}
            icon="account_balance"
            title={amount}
            sub={p.bank_name ? fill(s.toBank, { bank: p.bank_name, last4 }) : null}
          />
          <div className="p-4">
            <dl className="grid grid-cols-2 gap-2.5">
              <TicketField label={s.requested} value={day(p.requested_at)} />
              <TicketField label={s.paidOn} value={paid ? day(p.processed_at as string) : s.notYet} />
            </dl>
          </div>
          <TicketCut plain />
          <div className="p-4">
            <Kicker>{s.details}</Kicker>
            <div className="mt-1.5 text-sm">
              {p.bank_account_name ? <PriceRow label={s.accountName} value={p.bank_account_name} /> : null}
              {p.bank_name ? <PriceRow label={s.bank} value={p.bank_name} /> : null}
              {p.bank_branch ? <PriceRow label={s.branch} value={p.bank_branch} /> : null}
              {last4 ? <PriceRow label={s.accountEnding} value={`···· ${last4}`} /> : null}
              {p.bank_reference ? <PriceRow label={s.bankReference} value={p.bank_reference} /> : null}
            </div>
            {p.status === "failed" ? (
              <div role="note" className="mt-3 flex items-start gap-2.5 rounded-xl bg-danger-bg p-3 text-sm text-danger">
                <Icon name="error" className="mt-px flex-none text-[18px]" />
                <p className="min-w-0">
                  {p.failure_reason ? (
                    <b className="block font-extrabold">
                      {s.failed}: {p.failure_reason}
                    </b>
                  ) : null}
                  <span className="mt-0.5 block leading-relaxed">{s.failedNote}</span>
                </p>
              </div>
            ) : null}
            <p className="mt-3.5 text-center text-[11px] leading-relaxed text-muted-foreground">{s.keep}</p>
          </div>
        </TicketCard>
        <ReceiptActions
          bookingId=""
          canEmail={false}
          shareTitle={`${s.kicker} #${ref}`}
          shareText={fill(s.shareText, { ref: `#${ref}`, amount })}
        />
      </div>
    </div>
  );
}
