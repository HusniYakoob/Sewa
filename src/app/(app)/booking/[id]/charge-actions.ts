"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { isUuid } from "@/lib/server/guards";
import { MAX_EXTRA, MIN_EXTRA, MORE_TIME_OPTIONS } from "@/lib/pricing";
import { getDictionary, getLocale } from "@/i18n/server";
import { sendSoon } from "@/lib/server/notify";
import { bookingRpcError, type RpcResult } from "./rpc-result";
import { textProblem } from "@/lib/server/content-check";
import { timeProblemFromError } from "@/lib/service-hours";

export interface ChargeState {
  error?: string;
  ok?: boolean;
}

/**
 * More time and extras during a job (migration 0022). The seller asks, the
 * buyer approves by paying in the app or declines. The database functions
 * check who may do what and work out every amount; nothing about money is
 * taken from the form except the extra's price the seller types, which the
 * buyer then sees before paying.
 */
async function run(
  bookingId: string,
  fn: string,
  args: (userId: string) => Record<string, unknown>,
): Promise<ChargeState> {
  const t = await getDictionary();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.signedOut };
  if (!isUuid(bookingId)) return { error: t.booking.errors.notFound };
  if (!(await allow(`charge:${user.id}`, 30, 3600))) return { error: await tooMany() };

  const { data, error } = await createAdminClient().rpc(fn, args(user.id));
  if (error) {
    // Extra time past 10:00 PM is refused by the database (service hours).
    if (timeProblemFromError(error.message) === "past_closing") return { error: t.booking.errors.pastClosing };
    return { error: t.common.genericError };
  }
  const res = (data ?? {}) as RpcResult;
  if (res.error) return { error: bookingRpcError(res.error, t, await getLocale(), res) };

  sendSoon();
  revalidatePath(`/booking/${bookingId}`);
  return { ok: true };
}

/** Seller: ask the customer to pay for more time on an hourly job. */
export async function requestMoreTime(_prev: ChargeState, formData: FormData): Promise<ChargeState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const hours = Number(formData.get("hours"));
  if (!(MORE_TIME_OPTIONS as readonly number[]).includes(hours)) {
    return { error: (await getDictionary()).booking.errors.badHours };
  }
  return run(bookingId, "request_charge", (userId) => ({
    p_booking: bookingId,
    p_user: userId,
    p_kind: "time",
    p_hours: hours,
  }));
}

/** Seller: ask the customer to pay for an extra (parts, an added task). */
export async function requestExtra(_prev: ChargeState, formData: FormData): Promise<ChargeState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 80);
  const amount = Number(String(formData.get("amount") ?? "").replace(/,/g, ""));
  const e = (await getDictionary()).booking.errors;
  if (title.length < 3) return { error: e.titleNeeded };
  const titleProblem = await textProblem([title], { contacts: true });
  if (titleProblem) return { error: titleProblem };
  if (!Number.isFinite(amount) || amount < MIN_EXTRA || amount > MAX_EXTRA || Math.round(amount * 100) !== amount * 100) {
    return { error: e.badAmount };
  }
  return run(bookingId, "request_charge", (userId) => ({
    p_booking: bookingId,
    p_user: userId,
    p_kind: "extra",
    p_title: title,
    p_amount: amount,
  }));
}

/** Seller: take back a request the customer has not paid. */
export async function withdrawCharge(_prev: ChargeState, formData: FormData): Promise<ChargeState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const chargeId = String(formData.get("charge_id") ?? "");
  if (!isUuid(chargeId)) return { error: (await getDictionary()).booking.errors.notFound };
  return run(bookingId, "withdraw_charge", (userId) => ({ p_charge: chargeId, p_user: userId }));
}

/** Buyer: say no to more time or an extra. */
export async function declineCharge(_prev: ChargeState, formData: FormData): Promise<ChargeState> {
  const bookingId = String(formData.get("booking_id") ?? "");
  const chargeId = String(formData.get("charge_id") ?? "");
  if (!isUuid(chargeId)) return { error: (await getDictionary()).booking.errors.notFound };
  return run(bookingId, "decline_charge", (userId) => ({ p_charge: chargeId, p_user: userId }));
}
