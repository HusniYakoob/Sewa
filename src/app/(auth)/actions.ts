"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow, clientKey, TOO_MANY } from "@/lib/server/rate-limit";
import { blockedBy, getSettings, PAUSED } from "@/lib/server/settings";
import type { UserRole } from "@/lib/supabase/types";

export interface AuthState {
  error?: string;
  sent?: boolean;
}

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app";

/** Send a password reset email that links back to /reset-password. */
export async function requestPasswordReset(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter your email." };
  if (!(await allow(`reset:${await clientKey()}`, 5, 3600))) return { error: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: error.message };
  redirect(`/forgot-password/sent?email=${encodeURIComponent(email)}`);
}

/** Set a new password (called with an active recovery session). */
export async function updatePassword(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Reset link expired. Request a new one." };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/home");
}

/** Sign in with email + password, then send the user to their area. */
export async function signIn(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }
  const ip = await clientKey();
  if (
    !(await allow(`signin:${ip}`, 20, 900)) ||
    !(await allow(`signin:${email.toLowerCase()}`, 10, 900))
  ) {
    return { error: TOO_MANY };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "The email or password is not correct." };

  redirect("/home");
}

/**
 * Sign up with email + password. No role is collected here — the
 * handle_new_user trigger leaves onboarding_completed=false when no role is
 * in the auth metadata, so every new email account lands on /choose-role
 * just like a phone signup would.
 */
export async function signUp(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!fullName || !email || !password) {
    return { error: "Name, email and password are required." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  if (fullName.length > 80) return { error: "Enter a shorter name." };
  const paused = await blockedBy("signups");
  if (paused) return { error: paused };
  if (!(await allow(`signup:${await clientKey()}`, 5, 3600))) return { error: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) return { error: error.message };

  redirect("/home");
}

/** Sign out and return to the landing page. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** Start Google OAuth. Requires the Google provider enabled in Supabase Auth. */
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

/**
 * Text a one-time code to a Sri Lankan mobile number, then go to the phone
 * OTP screen. Requires an SMS provider (e.g. Twilio) enabled in Supabase
 * Auth — until then this errors gracefully with Supabase's own message.
 */
export async function sendPhoneCode(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const phone = String(formData.get("phone") ?? "").trim();
  if (!/^\+94\d{9}$/.test(phone)) {
    return { error: "Enter a valid Sri Lankan mobile number." };
  }
  const settings = await getSettings();
  if (settings.maintenance) return { error: PAUSED.maintenance };
  const ip = await clientKey();
  if (
    !(await allow(`sms:${ip}`, 5, 3600)) ||
    !(await allow(`sms:${phone}`, 3, 900))
  ) {
    return { error: TOO_MANY };
  }
  const supabase = await createClient();
  // While sign-ups are paused, existing accounts can still sign in.
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: settings.signups },
  });
  if (error) {
    return {
      error: settings.signups
        ? "The code could not be sent. Please try again shortly."
        : PAUSED.signups,
    };
  }
  redirect(`/verify-phone?phone=${encodeURIComponent(phone)}`);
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
  if (!/^\d{6}$/.test(token)) return { error: "Enter the 6-digit code." };
  if (!(await allow(`otp:${phone}`, 6, 900))) return { error: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) return { error: "That code is not correct or has expired." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Something went wrong. Try again." };

  // Phone verification is a trusted field: only the server sets it, and only
  // to the number Supabase Auth has just confirmed with the code.
  if (user.phone) {
    await createAdminClient()
      .from("profiles")
      .update({ phone: `+${user.phone.replace(/^\+/, "")}`, phone_verified: true })
      .eq("id", user.id);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  redirect(profile?.onboarding_completed ? "/home" : "/choose-role");
}

/**
 * a5 — finish onboarding by picking buyer or seller. Creates a
 * seller_profiles row (Starter plan) the first time someone chooses seller;
 * safe to call again later from Account's "Become a Seller" banner.
 */
export async function completeRoleChoice(formData: FormData): Promise<void> {
  const role = String(formData.get("role") ?? "") as UserRole;
  if (role !== "buyer" && role !== "seller") redirect("/choose-role");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/welcome");

  await supabase
    .from("profiles")
    .update({ role, active_context: role, onboarding_completed: true })
    .eq("id", user.id);

  if (role === "seller") {
    const { data: existing } = await supabase
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existing) {
      const { data: starterPlan } = await supabase
        .from("plans")
        .select("id, commission_rate")
        .eq("key", "starter")
        .maybeSingle();
      await supabase.from("seller_profiles").insert({
        user_id: user.id,
        plan_id: starterPlan?.id,
        commission_rate: starterPlan?.commission_rate ?? 0.1,
      });
    }
  }

  redirect("/notifications-permission");
}
