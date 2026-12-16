"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary, getLocale } from "@/i18n/server";
import { fill } from "@/i18n/format";
import { allow, clientKey, tooMany } from "@/lib/server/rate-limit";
import { getSettings } from "@/lib/server/settings";
import { emailLayout, sendEmail } from "@/lib/server/email";

export interface EmailChangeState {
  error?: string;
  /** The address a code was sent to (step two). */
  sentTo?: string;
  /** The address now on the account. */
  done?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_MINUTES = 15;
const MAX_TRIES = 5;
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");

function cleanEmail(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim().toLowerCase();
}

/** The code is kept only as a hash, tied to the person and the address. */
function hashCode(userId: string, email: string, code: string): string {
  return crypto.createHash("sha256").update(`${userId}:${email}:${code}`).digest("hex");
}

/**
 * Settings, Email Address, step one: email a 6-digit code to the new
 * address. An address on another account is refused without saying whose.
 */
export async function sendEmailChangeCode(
  _prev: EmailChangeState,
  formData: FormData,
): Promise<EmailChangeState> {
  const t = await getDictionary();
  const w = t.auth.emailSettings;
  const email = cleanEmail(formData.get("email"));
  if (email.length > 254 || !EMAIL_RE.test(email)) return { error: t.account.edit.emailInvalid };
  if ((await getSettings()).maintenance) return { error: t.common.paused.maintenance };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  const ip = await clientKey();
  if (
    !(await allow(`mail:${ip}`, 10, 3600)) ||
    !(await allow(`mail:${email}`, 3, 900)) ||
    !(await allow(`mailchange:${user.id}`, 5, 3600))
  ) {
    return { error: await tooMany() };
  }

  const admin = createAdminClient();
  const { data: me } = await admin.from("profiles").select("email, full_name").eq("id", user.id).maybeSingle();
  // Once an account has an email it is locked: only Support changes it
  // (console, user page). The app can only add the first one.
  if (me?.email || user.email) return { error: w.lockedError };
  const { data: inUse, error: checkError } = await admin.rpc("email_in_use", { p_email: email, p_except: user.id });
  if (checkError) return { error: t.common.genericError };
  if (inUse === true) return { error: w.cannotUse };

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const { error: saveError } = await admin.from("email_change_codes").upsert({
    user_id: user.id,
    email,
    code_hash: hashCode(user.id, email, code),
    expires_at: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(),
    attempts: 0,
    created_at: new Date().toISOString(),
  });
  if (saveError) return { error: t.common.genericError };

  const locale = await getLocale();
  const { html, text } = emailLayout({
    lang: locale,
    hello: fill(t.notify.ui.hello, { name: me?.full_name || "" }).replace(" ,", ","),
    title: w.mailTitle,
    body: w.mailBody,
    code,
    buttonLabel: w.mailButton,
    buttonUrl: `${SITE()}/settings/email`,
    footer: w.mailFooter,
    banner: "verification",
  });
  const sent = await sendEmail({ to: email, subject: `${w.mailTitle}: ${code}`, html, text });
  if (!sent.ok) return { error: t.auth.errors.codeNotSent };
  return { sentTo: email };
}

/**
 * Step two: check the code. On success the server changes the sign-in email
 * and the profile together, and tells the old address.
 */
export async function verifyEmailChangeCode(
  _prev: EmailChangeState,
  formData: FormData,
): Promise<EmailChangeState> {
  const t = await getDictionary();
  const w = t.auth.emailSettings;
  const email = cleanEmail(formData.get("email"));
  const token = String(formData.get("token") ?? "").trim();
  if (!EMAIL_RE.test(email)) return { error: t.account.edit.emailInvalid };
  if (!/^\d{6}$/.test(token)) return { error: t.auth.errors.enterCode, sentTo: email };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");
  if (!(await allow(`mailotp:${user.id}`, 10, 900))) return { error: await tooMany(), sentTo: email };

  const admin = createAdminClient();
  const { data: mine } = await admin.from("profiles").select("email").eq("id", user.id).maybeSingle();
  if (mine?.email || user.email) return { error: w.lockedError };
  const { data: row } = await admin
    .from("email_change_codes")
    .select("email, code_hash, expires_at, attempts")
    .eq("user_id", user.id)
    .maybeSingle();
  const pending = row as { email: string; code_hash: string; expires_at: string; attempts: number } | null;
  if (!pending || pending.email !== email) return { error: t.auth.errors.wrongCode, sentTo: email };
  if (new Date(pending.expires_at).getTime() < Date.now()) return { error: w.codeExpired, sentTo: email };
  if (pending.attempts >= MAX_TRIES) return { error: w.tooManyTries, sentTo: email };

  const given = Buffer.from(hashCode(user.id, email, token));
  const kept = Buffer.from(pending.code_hash);
  if (given.length !== kept.length || !crypto.timingSafeEqual(given, kept)) {
    await admin
      .from("email_change_codes")
      .update({ attempts: pending.attempts + 1 })
      .eq("user_id", user.id);
    return {
      error: pending.attempts + 1 >= MAX_TRIES ? w.tooManyTries : t.auth.errors.wrongCode,
      sentTo: email,
    };
  }

  // Checked again here: someone may have taken the address in the meantime.
  const { data: inUse } = await admin.rpc("email_in_use", { p_email: email, p_except: user.id });
  if (inUse === true) return { error: w.cannotUse };

  const { data: before } = await admin.from("profiles").select("email, full_name").eq("id", user.id).maybeSingle();
  const oldEmail = (before?.email ?? user.email ?? "").trim();

  const { error: authError } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true });
  if (authError) {
    if (authError.code === "email_exists" || /already/i.test(authError.message)) return { error: w.cannotUse };
    return { error: t.common.genericError, sentTo: email };
  }
  const { error: saveError } = await admin.from("profiles").update({ email }).eq("id", user.id);
  if (saveError) return { error: t.common.genericError, sentTo: email };
  await admin.from("email_change_codes").delete().eq("user_id", user.id);

  // Tell the old address, so a change nobody asked for is noticed.
  if (oldEmail && oldEmail.toLowerCase() !== email) {
    const locale = await getLocale();
    const { html, text } = emailLayout({
      lang: locale,
      hello: fill(t.notify.ui.hello, { name: before?.full_name || "" }).replace(" ,", ","),
      title: w.changedTitle,
      body: fill(w.changedBody, { email }),
      buttonLabel: w.changedButton,
      buttonUrl: `${SITE()}/support`,
      footer: "",
      banner: "verification",
    });
    await sendEmail({ to: oldEmail, subject: w.changedTitle, html, text });
  }

  revalidatePath("/account");
  revalidatePath("/settings");
  return { done: email };
}
