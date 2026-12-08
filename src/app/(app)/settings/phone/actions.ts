"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/i18n/server";
import { allow, clientKey, tooMany } from "@/lib/server/rate-limit";
import { getSettings } from "@/lib/server/settings";
import { markPhoneChange } from "./marker";

export interface PhoneChangeState {
  error?: string;
  /** The number a code was sent to (step two). */
  sentTo?: string;
  /** The number now on the account. */
  done?: string;
}

const LK_MOBILE = /^\+947\d{8}$/;

/** Last nine digits, as the database's normalized_phone() compares numbers. */
function lastNine(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "").slice(-9);
}

/**
 * Settings, Phone Number, step one: text a code to the new number through
 * Supabase Auth (phone_change, sent by the Send SMS hook). A number that
 * belongs to another account is refused without saying whose it is.
 */
export async function sendPhoneChangeCode(
  _prev: PhoneChangeState,
  formData: FormData,
): Promise<PhoneChangeState> {
  const t = await getDictionary();
  const phone = String(formData.get("phone") ?? "").replace(/\s/g, "");
  if (!LK_MOBILE.test(phone)) return { error: t.auth.errors.invalidPhone };
  if ((await getSettings()).maintenance) return { error: t.common.paused.maintenance };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  const ip = await clientKey();
  if (
    !(await allow(`sms:${ip}`, 5, 3600)) ||
    !(await allow(`sms:${phone}`, 3, 900)) ||
    !(await allow(`smschange:${user.id}`, 5, 3600))
  ) {
    return { error: await tooMany() };
  }

  if (user.phone && lastNine(user.phone) === lastNine(phone)) {
    return { error: t.auth.phoneSettings.sameNumber };
  }

  // Taken by another profile (verified or typed in)? Refuse before any SMS.
  const admin = createAdminClient();
  const { data: own } = await admin.from("profiles").select("phone").eq("id", user.id).maybeSingle();
  const ownHasIt = lastNine(own?.phone) === lastNine(phone);
  if (!ownHasIt) {
    const { data: inUse, error: checkError } = await admin.rpc("phone_in_use", { p: phone });
    if (!checkError && inUse === true) return { error: t.auth.phoneSettings.cannotUse };
  }

  await markPhoneChange(user.id, phone);
  const { error } = await supabase.auth.updateUser({ phone });
  if (error) {
    if (error.code === "phone_exists" || /already/i.test(error.message)) {
      return { error: t.auth.phoneSettings.cannotUse };
    }
    if (error.status === 429 || error.code === "over_sms_send_rate_limit") {
      return { error: await tooMany() };
    }
    return { error: t.auth.errors.codeNotSent };
  }
  return { sentTo: phone };
}

/**
 * Step two: check the code. On success Supabase Auth now holds the number,
 * and the server copies it to the profile as verified (as phone sign-in does).
 */
export async function verifyPhoneChangeCode(
  _prev: PhoneChangeState,
  formData: FormData,
): Promise<PhoneChangeState> {
  const t = await getDictionary();
  const phone = String(formData.get("phone") ?? "").replace(/\s/g, "");
  const token = String(formData.get("token") ?? "").trim();
  if (!LK_MOBILE.test(phone)) return { error: t.auth.errors.invalidPhone };
  if (!/^\d{6}$/.test(token)) return { error: t.auth.errors.enterCode, sentTo: phone };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  if (
    !(await allow(`otp:${phone}`, 6, 900)) ||
    !(await allow(`otpchange:${user.id}`, 10, 900))
  ) {
    return { error: await tooMany(), sentTo: phone };
  }

  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "phone_change" });
  if (error) {
    if (error.code === "user_banned" || /banned/i.test(error.message)) redirect("/banned");
    if (error.status === 429) return { error: await tooMany(), sentTo: phone };
    return { error: t.auth.errors.wrongCode, sentTo: phone };
  }

  const {
    data: { user: updated },
  } = await supabase.auth.getUser();
  if (!updated?.phone) return { error: t.common.genericError, sentTo: phone };

  // Trusted field: only the server writes it, and only the number Supabase
  // Auth has just confirmed with the code.
  const confirmed = `+${updated.phone.replace(/^\+/, "")}`;
  const { error: saveError } = await createAdminClient()
    .from("profiles")
    .update({ phone: confirmed, phone_verified: true })
    .eq("id", updated.id);
  if (saveError) return { error: t.common.genericError, sentTo: phone };

  return { done: confirmed };
}
