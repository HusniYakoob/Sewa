"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { sendEmail, emailLayout } from "@/lib/server/email";
import { formatLKR } from "@/lib/pricing";
import { bookingMoney } from "@/lib/booking-money";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill, formatDate } from "@/i18n/format";

export interface ReceiptEmailState {
  ok?: boolean;
  error?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");

/**
 * Email the receipt of a paid booking to the buyer's own account address.
 * Only the buyer may ask, only for a paid booking, a few times an hour. The
 * address is read on the server and never sent to the browser.
 */
export async function emailReceipt(bookingId: string): Promise<ReceiptEmailState> {
  const t = await getDictionary();
  const w = t.booking.receipt;
  if (typeof bookingId !== "string" || !UUID.test(bookingId)) return { error: t.booking.errors.notFound };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };

  if (!(await allow(`receipt-email:${user.id}`, 5, 3600))) return { error: await tooMany() };

  // Read through the caller's own session first, so row-level security decides access.
  const { data } = await supabase
    .from("bookings")
    .select(
      "id, buyer_id, paid_at, scheduled_at, completed_at, service_amount, buyer_fee, total_charged, unused_refund, service:services(title), seller:seller_profiles(profile:profiles(full_name))",
    )
    .eq("id", bookingId)
    .maybeSingle();
  const b = data as unknown as {
    id: string;
    buyer_id: string;
    paid_at: string | null;
    scheduled_at: string;
    completed_at: string | null;
    service_amount: number;
    buyer_fee: number;
    total_charged: number;
    unused_refund: number | null;
    service: { title: string } | null;
    seller: { profile: { full_name: string } | null } | null;
  } | null;
  if (!b) return { error: t.booking.errors.notFound };
  if (b.buyer_id !== user.id) return { error: t.booking.errors.notYours };
  if (!b.paid_at) return { error: w.emailFailed };

  const { data: chargeRows } = await supabase
    .from("booking_charges")
    .select("service_amount, total")
    .eq("booking_id", bookingId)
    .eq("status", "paid");
  const money = bookingMoney(b, (chargeRows ?? []) as { service_amount: number; total: number }[]);

  try {
    const admin = createAdminClient();
    const { data: person } = await admin
      .from("profiles")
      .select("full_name, email")
      .eq("id", user.id)
      .maybeSingle();
    const to = (person as { full_name: string | null; email: string | null } | null)?.email ?? user.email ?? null;
    if (!to) return { error: w.noEmail };
    if (!process.env.RESEND_API_KEY) return { error: w.emailFailed };

    const locale = await getLocale();
    const ref = `SW-${b.id.slice(0, 5).toUpperCase()}`;
    const service = b.service?.title ?? t.booking.form.service;
    const { html, text } = emailLayout({
      lang: locale,
      hello: fill(t.notify.ui.hello, { name: person?.full_name ?? "" }).replace(" ,", ","),
      title: fill(w.emailTitle, { service }),
      body: [w.emailLead, money.extraTotal > 0 ? fill(w.emailAdded, { extras: formatLKR(money.extraTotal) }) : null]
        .filter(Boolean)
        .join(" "),
      rows: [
        [w.rowBooking, ref],
        [w.rowWith, b.seller?.profile?.full_name ?? ""],
        [w.rowDate, formatDate(b.completed_at ?? b.scheduled_at, locale)],
        [w.rowService, formatLKR(money.service)],
        [w.rowFee, formatLKR(money.fee)],
        ...(money.refund > 0 ? ([[w.rowRefund, `- ${formatLKR(money.refund)}`]] as [string, string][]) : []),
        [w.totalPaid, formatLKR(money.total)],
      ],
      totalLast: true,
      banner: "done",
      buttonLabel: w.emailButton,
      buttonUrl: `${SITE()}/bookings/${b.id}/receipt`,
      footer: w.emailFooter,
    });
    const res = await sendEmail({ to, subject: fill(w.emailSubject, { ref }), html, text });
    return res.ok ? { ok: true } : { error: w.emailFailed };
  } catch {
    return { error: w.emailFailed };
  }
}
