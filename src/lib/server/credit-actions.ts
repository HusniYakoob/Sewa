"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/i18n/server";
import { isUuid } from "@/lib/server/guards";
import { allow } from "@/lib/server/rate-limit";
import { blockedBy } from "@/lib/server/settings";
import { settleBookingPayment } from "@/lib/server/booking-payment";
import { REF_COOKIE, cleanCode } from "@/lib/referral";

export interface CreditState {
  error?: string;
  ok?: boolean;
  message?: string;
}

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

/** Turn Sewa Credit on or off for a booking that is not paid yet. */
export async function setCreditUse(_prev: CreditState, formData: FormData): Promise<CreditState> {
  const t = await getDictionary();
  const bookingId = String(formData.get("booking_id") ?? "");
  const use = formData.get("use") === "1";
  if (!isUuid(bookingId)) return { error: t.common.genericError };
  const { supabase, user } = await signedIn();
  if (!user) return { error: t.common.signedOut };
  const { data, error } = await supabase.rpc("booking_set_credit", { p_booking: bookingId, p_use: use });
  const res = (data ?? {}) as { ok?: boolean; error?: string };
  if (error || !res.ok) return { error: res.error === "not_open" ? t.credit.notOpen : t.common.genericError };
  revalidatePath(`/pay/${bookingId}`);
  return { ok: true };
}

/**
 * Pay for a booking with Sewa Credit alone. Only when the customer has
 * chosen credit and it covers the whole price; the database checks the
 * balance again as it takes it.
 */
export async function payWithCredit(_prev: CreditState, formData: FormData): Promise<CreditState> {
  const t = await getDictionary();
  const bookingId = String(formData.get("booking_id") ?? "");
  if (!isUuid(bookingId)) return { error: t.common.genericError };
  const paused = await blockedBy("payments");
  if (paused) return { error: paused };
  const { supabase, user } = await signedIn();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`credit-pay:${user.id}`, 10, 600))) return { error: t.common.genericError };

  // Read through the customer's own access, so only their booking is found.
  const { data: row } = await supabase
    .from("bookings")
    .select("id, buyer_id, status, paid_at, total_charged, credit_used")
    .eq("id", bookingId)
    .maybeSingle();
  const b = row as {
    id: string;
    buyer_id: string;
    status: string;
    paid_at: string | null;
    total_charged: number;
    credit_used: number;
  } | null;
  if (!b || b.buyer_id !== user.id) return { error: t.common.genericError };
  if (b.paid_at) redirect(`/booking/${bookingId}/requested`);
  if (b.status !== "pending") return { error: t.credit.notOpen };
  if (Number(b.credit_used) < Number(b.total_charged)) return { error: t.common.genericError };

  const result = await settleBookingPayment(createAdminClient(), {
    bookingId,
    cash: 0,
    payhereId: null,
    method: "sewa_credit",
  });
  if (result.event === "credit_short_unpaid") {
    revalidatePath(`/pay/${bookingId}`);
    return { error: t.credit.notEnough };
  }
  if (result.event === "credit_short_refunded" || result.event === "payment_failed") {
    return { error: t.common.genericError };
  }
  if (result.paid || result.event === "already") redirect(`/booking/${bookingId}/requested`);
  redirect(`/booking/${bookingId}`);
}

/** Take a refund that is waiting to be sent to the card as Sewa Credit now. */
export async function takeRefundAsCredit(_prev: CreditState, formData: FormData): Promise<CreditState> {
  const t = await getDictionary();
  const refundId = String(formData.get("refund_id") ?? "");
  if (!isUuid(refundId)) return { error: t.common.genericError };
  const { supabase, user } = await signedIn();
  if (!user) return { error: t.common.signedOut };
  const { data, error } = await supabase.rpc("take_refund_as_credit", { p_refund: refundId });
  const res = (data ?? {}) as { ok?: boolean; error?: string };
  if (error || !res.ok) return { error: t.common.genericError };
  revalidatePath(`/refunds/${refundId}`);
  revalidatePath("/credit");
  return { ok: true, message: t.credit.taken };
}

/** Join with a friend's code (Invite Friends, Have a Code?). */
export async function applyInviteCode(_prev: CreditState, formData: FormData): Promise<CreditState> {
  const t = await getDictionary();
  const code = cleanCode(String(formData.get("code") ?? ""));
  const { supabase, user } = await signedIn();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`invite-code:${user.id}`, 8, 3600))) return { error: t.common.genericError };
  if (!code) return { error: t.credit.codeErrors.bad_code };
  const { data, error } = await supabase.rpc("claim_referral", { p_code: code });
  const res = (data ?? {}) as { ok?: boolean; error?: keyof typeof t.credit.codeErrors };
  if (error) return { error: t.common.genericError };
  if (!res.ok) return { error: (res.error && t.credit.codeErrors[res.error]) || t.common.genericError };
  (await cookies()).delete(REF_COOKIE);
  revalidatePath("/invite");
  return { ok: true, message: t.credit.codeAdded };
}

/**
 * After sign-up: a code from an invite link (kept in a cookie by /r/CODE) is
 * added once the account is set up. Never blocks onboarding.
 */
export async function claimInviteFromCookie(): Promise<void> {
  try {
    const jar = await cookies();
    const code = cleanCode(jar.get(REF_COOKIE)?.value ?? "");
    if (!code) return;
    const supabase = await createClient();
    await supabase.rpc("claim_referral", { p_code: code });
    jar.delete(REF_COOKIE);
  } catch {
    // The person can still add the code on Invite Friends.
  }
}

/** Set or change a Remind Me on a finished job. */
export async function setReminder(_prev: CreditState, formData: FormData): Promise<CreditState> {
  const t = await getDictionary();
  const bookingId = String(formData.get("booking_id") ?? "");
  const months = Number(formData.get("months") ?? 0);
  if (!isUuid(bookingId) || ![1, 2, 3, 6, 12].includes(months)) return { error: t.common.genericError };
  const { supabase, user } = await signedIn();
  if (!user) return { error: t.common.signedOut };
  const { data, error } = await supabase.rpc("set_reminder", { p_booking: bookingId, p_months: months });
  const res = (data ?? {}) as { ok?: boolean };
  if (error || !res.ok) return { error: t.common.genericError };
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/reminders");
  return { ok: true, message: t.credit.reminderSaved };
}

export async function cancelReminder(_prev: CreditState, formData: FormData): Promise<CreditState> {
  const t = await getDictionary();
  const bookingId = String(formData.get("booking_id") ?? "");
  if (!isUuid(bookingId)) return { error: t.common.genericError };
  const { supabase, user } = await signedIn();
  if (!user) return { error: t.common.signedOut };
  const { data, error } = await supabase.rpc("cancel_reminder", { p_booking: bookingId });
  const res = (data ?? {}) as { ok?: boolean };
  if (error || !res.ok) return { error: t.common.genericError };
  revalidatePath(`/booking/${bookingId}`);
  revalidatePath("/reminders");
  return { ok: true, message: t.credit.reminderCancelled };
}
