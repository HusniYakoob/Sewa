"use server";

import { redirect } from "next/navigation";
import { claimInviteFromCookie } from "@/lib/server/credit-actions";
import { cookies } from "next/headers";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, clientKey, tooMany } from "@/lib/server/rate-limit";
import { blockedBy, getSettings } from "@/lib/server/settings";
import { getDictionary, getLocale } from "@/i18n/server";
import { recordSignIn } from "@/lib/server/devices";
import { takeReturnTo } from "@/lib/server/return-to";
import { meetsPasswordRules, passwordProblem } from "@/lib/server/passwords";
import { grantResendPass, hasResendPass, verifyTurnstile } from "@/lib/server/turnstile";
import type { UserRole } from "@/lib/supabase/types";
import { PLACE_COOKIE, placeById } from "@/lib/places";
import { textProblem } from "@/lib/server/content-check";

export interface AuthState {
  error?: string;
  sent?: boolean;
}

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app";

/**
 * Sends the 6-digit email codes (sign-up confirmation, email code sign-in,
 * resend). The cookie client always uses the PKCE link flow, and Supabase then
 * stores the code in a form the plain 6-digit check (verifyOtp) refuses as
 * "expired or invalid". Codes are therefore requested with the standard
 * one-time-code flow; this client keeps no session of its own.
 */
function codeSender() {
  return createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Dictionary = Awaited<ReturnType<typeof getDictionary>>;
type AuthFailure = { code?: string; message?: string; status?: number } | null | undefined;

function cleanEmail(value: FormDataEntryValue | null): string {
  return String(value ?? "").trim().toLowerCase();
}

function validEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

/** Supabase's own ban (set from the console) on any sign-in path. */
function isBanned(error: AuthFailure): boolean {
  return Boolean(error && (error.code === "user_banned" || /banned/i.test(error.message ?? "")));
}

function isRateLimited(error: AuthFailure): boolean {
  return Boolean(
    error &&
      (error.status === 429 ||
        error.code === "over_request_rate_limit" ||
        error.code === "over_email_send_rate_limit" ||
        error.code === "over_sms_send_rate_limit"),
  );
}

/**
 * A translated message for a Supabase Auth error. Supabase's own text is
 * never shown: it can be technical, English only, or say too much.
 */
function authMessage(error: AuthFailure, t: Dictionary, fallback: string): string {
  if (isRateLimited(error)) return t.common.tooMany;
  switch (error?.code) {
    case "weak_password":
      return t.auth.errors.passwordRules;
    case "same_password":
      return t.auth.errors.samePassword;
    case "otp_expired":
      return t.auth.errors.wrongCode;
    case "invalid_credentials":
      return t.auth.errors.wrongLogin;
    case "signup_disabled":
      return t.common.paused.signups;
    default:
      return fallback;
  }
}

function verifyEmailUrl(email: string, mode: "signup" | "signin" | "reset"): string {
  return `/verify-email?mode=${mode}&email=${encodeURIComponent(email)}`;
}

/**
 * Send a password reset email that links back to /reset-password. Whether or
 * not the email has an account, the same "Check Your Email" screen follows.
 */
export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const email = cleanEmail(formData.get("email"));
  if (!email) return { error: t.auth.errors.enterEmail };
  if (!validEmail(email)) return { error: t.auth.errors.invalidEmail };
  if (
    !(await allow(`reset:${await clientKey()}`, 5, 3600)) ||
    !(await allow(`reset:${email}`, 3, 3600))
  ) {
    return { error: await tooMany() };
  }
  if (!(await verifyTurnstile(formData))) return { error: t.auth.errors.botCheck };

  // Errors (no such account, too many emails) are not shown: the answer is
  // the same for every address. The email carries a code (Reset Password
  // template, {{ .Token }}), checked on the Verify Email screen; a code works
  // on any device, unlike a link tied to the browser that asked for it.
  await codeSender().auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE}/auth/callback?next=/reset-password`,
  });
  await grantResendPass(`email:${email}`);
  redirect(verifyEmailUrl(email, "reset"));
}

/**
 * Set a new password (called with an active recovery session), then sign out
 * every other device.
 */
export async function updatePassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");
  if (password !== confirmPassword) {
    return { error: t.auth.errors.passwordMismatch };
  }
  if (!(await allow(`pwreset:${await clientKey()}`, 10, 900))) return { error: await tooMany() };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: t.auth.errors.resetExpired };
  }
  if (!(await allow(`pwreset:${user.id}`, 5, 900))) return { error: await tooMany() };
  const problem = await passwordProblem(password);
  if (problem) return { error: problem };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "reauthentication_needed" || error.code === "session_not_found") {
      return { error: t.auth.errors.resetExpired };
    }
    return { error: authMessage(error, t, t.common.genericError) };
  }
  await supabase.auth.signOut({ scope: "others" });
  redirect("/reset-password/done");
}

/** Sign in with email + password, then send the user to their area. */
export async function signIn(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const email = cleanEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: t.auth.errors.enterEmailPassword };
  }
  if (!validEmail(email)) return { error: t.auth.errors.invalidEmail };
  const ip = await clientKey();
  if (
    !(await allow(`signin:${ip}`, 20, 900)) ||
    !(await allow(`signin:${email}`, 10, 900))
  ) {
    return { error: await tooMany() };
  }
  if (!(await verifyTurnstile(formData))) return { error: t.auth.errors.botCheck };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (isBanned(error)) redirect("/banned");
    if (error.code === "email_not_confirmed") {
      // Only reached with the right password: send a fresh code and ask for it.
      await codeSender().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${SITE}/auth/callback?next=/choose-role` },
      });
      await grantResendPass(`email:${email}`);
      redirect(verifyEmailUrl(email, "signup"));
    }
    return { error: authMessage(error, t, t.auth.errors.wrongLogin) };
  }

  await recordSignIn();
  redirect(await takeReturnTo());
}

/**
 * Sign up with email + password. No role is collected here — the
 * handle_new_user trigger leaves onboarding_completed=false when no role is
 * in the auth metadata, so every new email account lands on /choose-role
 * just like a phone signup would.
 *
 * With email confirmation on (Supabase), no session comes back: the person
 * goes to the Verify Email screen and types the 6-digit code from the email.
 * An email that already has an account gets the same screen, so this form
 * never tells anyone which emails are registered.
 */
export async function signUp(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = cleanEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");

  if (!fullName || !email || !password) {
    return { error: t.auth.errors.signupRequired };
  }
  if (fullName.length > 80) return { error: t.auth.errors.nameTooLong };
  const nameProblem = await textProblem([fullName], { contacts: true });
  if (nameProblem) return { error: nameProblem };
  if (!validEmail(email)) return { error: t.auth.errors.invalidEmail };
  if (!meetsPasswordRules(password)) {
    return { error: (await passwordProblem(password)) ?? t.auth.errors.passwordRules };
  }
  const paused = await blockedBy("signups");
  if (paused) return { error: paused };
  if (!(await allow(`signup:${await clientKey()}`, 5, 3600))) return { error: await tooMany() };
  if (!(await verifyTurnstile(formData))) return { error: t.auth.errors.botCheck };
  const problem = await passwordProblem(password);
  if (problem) return { error: problem };

  const { data, error } = await codeSender().auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${SITE}/auth/callback?next=/choose-role`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      await grantResendPass(`email:${email}`);
      redirect(verifyEmailUrl(email, "signup"));
    }
    if (isBanned(error)) redirect("/banned");
    return { error: authMessage(error, t, t.common.genericError) };
  }

  if (data.session) {
    // Email confirmation is off: keep the new session in the cookies.
    const supabase = await createClient();
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
    await recordSignIn();
    redirect("/home");
  }
  await grantResendPass(`email:${email}`);
  redirect(verifyEmailUrl(email, "signup"));
}

/**
 * Password-free sign-in: email a 6-digit code to an existing account. Never
 * creates an account, and the answer is the same whether or not the email
 * has one ("If an account exists, we sent a code").
 */
export async function requestEmailCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const email = cleanEmail(formData.get("email"));
  if (!email) return { error: t.auth.errors.enterEmail };
  if (!validEmail(email)) return { error: t.auth.errors.invalidEmail };
  if (
    !(await allow(`emailcode:${await clientKey()}`, 10, 3600)) ||
    !(await allow(`emailcode:${email}`, 3, 900))
  ) {
    return { error: await tooMany() };
  }
  if (!(await verifyTurnstile(formData))) return { error: t.auth.errors.botCheck };

  // Errors are not shown: they would tell which emails have accounts.
  await codeSender().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${SITE}/auth/callback?next=/home` },
  });
  await grantResendPass(`email:${email}`);
  redirect(verifyEmailUrl(email, "signin"));
}

/** Send the email code again (Verify Email screen), at most once a minute. */
export async function resendEmailCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = cleanEmail(formData.get("email"));
  const rawMode = formData.get("mode");
  const mode = rawMode === "signup" || rawMode === "reset" ? rawMode : "signin";
  const startOver = mode === "reset" ? "/forgot-password" : "/email-code";
  if (!validEmail(email)) redirect(startOver);
  // The screen has no bot check of its own; it relies on the one passed on
  // the way in. After 20 minutes, ask again on the code request screen.
  if (!(await hasResendPass(`email:${email}`))) redirect(startOver);
  if (
    !(await allow(`resend60:${email}`, 1, 60)) ||
    !(await allow(`emailcode:${email}`, 5, 3600)) ||
    !(await allow(`emailcode:${await clientKey()}`, 10, 3600))
  ) {
    return { error: await tooMany() };
  }

  const supabase = codeSender();
  if (mode === "reset") {
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${SITE}/auth/callback?next=/reset-password`,
    });
  } else if (mode === "signup") {
    await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${SITE}/auth/callback?next=/choose-role` },
    });
  } else {
    await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${SITE}/auth/callback?next=/home` },
    });
  }
  return { sent: true };
}

/**
 * Check the 6-digit email code: confirms a new account (sign-up) or signs in
 * an existing one (email code). New accounts go on to choose a role.
 */
export async function verifyEmailCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const email = cleanEmail(formData.get("email"));
  const token = String(formData.get("token") ?? "").trim();
  const rawMode = formData.get("mode");
  const mode = rawMode === "signup" || rawMode === "reset" ? rawMode : "signin";
  // Supabase's email code length is a project setting (6 to 10 digits).
  if (!/^\d{6,10}$/.test(token)) return { error: t.auth.errors.enterCode };
  if (!validEmail(email)) return { error: t.auth.errors.wrongCode };
  if (
    !(await allow(`otp:${email}`, 6, 900)) ||
    !(await allow(`otp:${await clientKey()}`, 30, 900))
  ) {
    return { error: await tooMany() };
  }

  const supabase = await createClient();
  // "email" covers both the sign-up confirmation code and the sign-in code
  // ("signup" and "magiclink" are deprecated names for the same check).
  const { error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: mode === "reset" ? "recovery" : "email",
  });
  if (error) {
    if (isBanned(error)) redirect("/banned");
    return { error: authMessage(error, t, t.auth.errors.wrongCode) };
  }

  await recordSignIn();
  // Reset: the code signed them in for this one purpose; now a new password.
  redirect(mode === "reset" ? "/reset-password" : mode === "signup" ? "/choose-role" : await takeReturnTo());
}

/** Sign out and return to the landing page. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // In the phone apps: this phone stops getting this person's alerts.
  const jar = await cookies();
  const pushToken = jar.get("sewa_push")?.value;
  if (pushToken) {
    await supabase.from("push_devices").delete().eq("token", pushToken);
    jar.delete("sewa_push");
  }
  await supabase.auth.signOut();
  redirect("/");
}

/** Start Google OAuth. Requires the Google provider enabled in Supabase Auth. */
/**
 * Google's own sign-in button (Google Identity Services): Google hands the
 * browser a signed ID token for Sewa's client ID, and Supabase checks it
 * (signature, audience, expiry and the nonce we made for this attempt)
 * before signing the person in. Google's screen then names Sewa and this
 * site, not the Supabase project address.
 */
export async function signInWithGoogleIdToken(credential: string, nonce: string): Promise<AuthState> {
  const t = await getDictionary();
  if (
    typeof credential !== "string" ||
    typeof nonce !== "string" ||
    credential.length < 20 ||
    credential.length > 8000 ||
    !/^[A-Za-z0-9_-]{16,128}$/.test(nonce)
  ) {
    return { error: t.auth.login.googleFailed };
  }
  if (!(await allow(`google:${await clientKey()}`, 20, 900))) return { error: await tooMany() };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
  if (error) {
    if (isBanned(error)) redirect("/banned");
    return { error: authMessage(error, t, t.auth.login.googleFailed) };
  }
  await recordSignIn();
  redirect(await takeReturnTo());
}

export async function signInWithGoogle(): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${SITE}/auth/callback?next=/home` },
  });
  if (error || !data?.url) {
    redirect("/login?error=google");
  }
  redirect(data.url);
}

/** Rate limits shared by the first phone code and Resend. */
async function smsAllowed(phone: string): Promise<boolean> {
  const ip = await clientKey();
  return (await allow(`sms:${ip}`, 5, 3600)) && (await allow(`sms:${phone}`, 3, 900));
}

async function textSignInCode(phone: string): Promise<AuthState | null> {
  const t = await getDictionary();
  const settings = await getSettings();
  const supabase = await createClient();
  // While sign-ups are paused, existing accounts can still sign in.
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: settings.signups },
  });
  if (error) {
    if (isRateLimited(error)) return { error: t.common.tooMany };
    return {
      error: settings.signups ? t.auth.errors.codeNotSent : t.common.paused.signups,
    };
  }
  return null;
}

/**
 * Text a one-time code to a Sri Lankan mobile number, then go to the phone
 * OTP screen. The SMS goes out through the Send SMS hook (Text.lk).
 */
export async function sendPhoneCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const phone = String(formData.get("phone") ?? "").trim();
  if (!/^\+947\d{8}$/.test(phone)) {
    return { error: t.auth.errors.invalidPhone };
  }
  const settings = await getSettings();
  if (settings.maintenance) return { error: t.common.paused.maintenance };
  if (!(await smsAllowed(phone))) return { error: await tooMany() };
  if (!(await verifyTurnstile(formData))) return { error: t.auth.errors.botCheck };

  const failed = await textSignInCode(phone);
  if (failed) return failed;
  await grantResendPass(`sms:${phone}`);
  redirect(`/verify-phone?phone=${encodeURIComponent(phone)}`);
}

/** Resend on the phone code screen (no widget there: relies on the check passed on /phone). */
export async function resendPhoneCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const t = await getDictionary();
  const phone = String(formData.get("phone") ?? "").trim();
  if (!/^\+947\d{8}$/.test(phone)) redirect("/phone");
  if (!(await hasResendPass(`sms:${phone}`))) redirect("/phone");
  const settings = await getSettings();
  if (settings.maintenance) return { error: t.common.paused.maintenance };
  if (!(await allow(`smsresend:${phone}`, 1, 30)) || !(await smsAllowed(phone))) {
    return { error: await tooMany() };
  }
  const failed = await textSignInCode(phone);
  return failed ?? { sent: true };
}

/**
 * Verify the phone OTP and sign in. First-time accounts (onboarding not yet
 * completed) go to /choose-role; returning users go straight to /home.
 */
export async function verifyPhoneCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const phone = String(formData.get("phone") ?? "").trim();
  const token = String(formData.get("token") ?? "").trim();
  const t = await getDictionary();
  if (!/^\d{6}$/.test(token)) return { error: t.auth.errors.enterCode };
  if (!/^\+947\d{8}$/.test(phone)) return { error: t.auth.errors.invalidPhone };
  if (
    !(await allow(`otp:${phone}`, 6, 900)) ||
    !(await allow(`otp:${await clientKey()}`, 30, 900))
  ) {
    return { error: await tooMany() };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) {
    if (isBanned(error)) redirect("/banned");
    return { error: authMessage(error, t, t.auth.errors.wrongCode) };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.common.genericError };

  // Phone verification is a trusted field: only the server sets it, and only
  // to the number Supabase Auth has just confirmed with the code.
  if (user.phone) {
    await createAdminClient()
      .from("profiles")
      .update({ phone: `+${user.phone.replace(/^\+/, "")}`, phone_verified: true })
      .eq("id", user.id);
  }

  await recordSignIn();

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  redirect(profile?.onboarding_completed ? await takeReturnTo() : "/choose-role");
}

export type OnboardingState = { error?: string };

const YEAR = 60 * 60 * 24 * 365;

/**
 * a5: finish onboarding. The role (buyer or seller), the person's name and,
 * for a buyer, their area are saved together, so an account is never marked
 * as set up without a name. A seller gets a seller_profiles row on the
 * Starter plan first, made on the server as in becomeSeller, so nothing the
 * browser sends can pick a plan. Without a verified phone, the last step is
 * Add Your Phone Number; otherwise Home.
 */
export async function completeOnboarding(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const t = await getDictionary();
  const role = String(formData.get("role") ?? "") as UserRole;
  if (role !== "buyer" && role !== "seller") return { error: t.auth.role.failed };
  const fullName = String(formData.get("full_name") ?? "").replace(/\s+/g, " ").trim();
  if (!fullName) return { error: t.account.edit.nameRequired };
  if (fullName.length > 80) return { error: t.account.edit.nameTooLong };
  const nameProblem = await textProblem([fullName], { contacts: true });
  if (nameProblem) return { error: nameProblem };
  const place = role === "buyer" ? placeById(String(formData.get("place_id") ?? "")) : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  if (role === "seller") {
    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existing) {
      const { data: starter } = await admin
        .from("plans")
        .select("id, commission_rate")
        .eq("key", "starter")
        .maybeSingle();
      if (!starter) return { error: t.auth.role.failed };
      const { error } = await admin.from("seller_profiles").insert({
        user_id: user.id,
        plan_id: starter.id,
        commission_rate: starter.commission_rate,
      });
      if (error && error.code !== "23505") return { error: t.auth.role.failed };
    }
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .update({
      role,
      active_context: role,
      full_name: fullName,
      // The language picked on Welcome or here, so emails and texts match.
      locale: await getLocale(),
      onboarding_completed: true,
    })
    .eq("id", user.id)
    .select("phone_verified")
    .maybeSingle();
  if (profileError || !profile) return { error: t.auth.role.failed };

  // The same cookie the Location pill on Home keeps, so it can change it later.
  if (place) {
    (await cookies()).set(PLACE_COOKIE, place.id, {
      maxAge: YEAR,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }

  // Joined from an invite link: add the friend's code now (never blocks).
  await claimInviteFromCookie();

  redirect(profile.phone_verified ? await takeReturnTo() : "/add-phone");
}
