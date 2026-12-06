import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/components/ui/icon";
import { AppHeader } from "@/components/nav/app-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Kicker, PriceRow, PriceTotal } from "@/app/(app)/booking/[id]/booking-ui";
import { formatLKR } from "@/lib/pricing";
import { getDictionary, getLocale } from "@/i18n/server";
import { dateTag, fill } from "@/i18n/format";

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getDictionary();
  const w = t.booking.receipt;
  const tag = dateTag(await getLocale());
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, status, completed_at, service_amount, buyer_fee, total_charged, service_id, service:services(title), seller:seller_profiles(profile:profiles(full_name))",
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const b = data as unknown as {
    id: string;
    status: string;
    completed_at: string | null;
    service_amount: number;
    buyer_fee: number;
    total_charged: number;
    service_id: string;
    service: { title: string } | null;
    seller: { profile: { full_name: string } | null } | null;
  };

  const { data: payment } = await supabase
    .from("payments")
    .select("payhere_payment_id, payment_method, created_at")
    .eq("booking_id", id)
    .maybeSingle();

  const ref = `SW-${id.slice(0, 5).toUpperCase()}`;
  const txn = payment?.payhere_payment_id ?? "—";

  return (
    <div className="pb-24">
      <AppHeader title={w.title} backHref="/bookings?tab=completed" />

      <div className="mt-4 flex flex-col gap-[11px] px-5">
        <section className="rounded-xl border border-border bg-surface p-3.5">
          <Badge variant="success">
            <Icon name="check_circle" />
            {w.paymentCompleted}
          </Badge>
          <h2 className="mt-3 text-[23px] tracking-tight">{b.service?.title ?? t.booking.form.service}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {fill(w.withName, { name: b.seller?.profile?.full_name ?? "" })} · #{ref}
          </p>

          <div className="mt-3.5 border-t border-border pt-3">
            <Kicker>{w.summary}</Kicker>
            <div className="mt-1.5">
              <PriceRow label={b.service?.title ?? t.booking.form.service} value={formatLKR(b.service_amount)} />
              <PriceRow label={t.booking.form.serviceFee} value={formatLKR(b.buyer_fee)} />
              <PriceTotal label={w.totalPaid} value={formatLKR(b.total_charged)} />
            </div>
          </div>

          <dl className="mt-3.5 border-t border-border text-xs">
            <MetaRow label={w.method} value={payment?.payment_method ?? "PayHere"} />
            <MetaRow label={w.transactionId} value={txn} />
            <MetaRow
              label={t.booking.detail.date}
              value={
                b.completed_at
                  ? new Date(b.completed_at).toLocaleDateString(tag, {
                      dateStyle: "medium",
                    })
                  : "—"
              }
            />
          </dl>
        </section>

        <div className="grid grid-cols-3 gap-2">
          <ActionButton icon="picture_as_pdf" label={w.downloadPdf} />
          <ActionButton icon="mail" label={w.emailReceipt} />
          <ActionButton icon="share" label={w.share} />
        </div>

        <div className="mt-1 flex flex-col gap-2">
          <Link href={`/service/${b.service_id}`} className={buttonVariants({ block: true })}>
            {w.bookAgain}
          </Link>
          <Link
            href={`/help/report?booking=${id}`}
            className={cn(buttonVariants({ variant: "outline", block: true }), "text-danger")}
          >
            <Icon name="flag" />
            {w.report}
          </Link>
          <Link href="/help" className={buttonVariants({ variant: "ghost", size: "sm", block: true })}>
            <Icon name="support_agent" />
            {w.support}
          </Link>
        </div>
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border py-2.5 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-extrabold [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

function ActionButton({ icon, label }: { icon: string; label: string }) {
  return (
    <button
      type="button"
      className="flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-[9px] bg-surface-muted px-1.5 py-2.5 hover:bg-hover"
    >
      <Icon name={icon} className="text-lg" />
      <span className="text-center text-[11px] font-extrabold leading-tight">{label}</span>
    </button>
  );
}
