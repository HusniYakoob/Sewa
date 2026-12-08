"use server";

import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";
import { allow, clientKey, tooMany } from "@/lib/server/rate-limit";
import { passwordProblem } from "@/lib/server/passwords";

export interface ChangePasswordState {
  error?: string;
  done?: boolean;
}

/**
 * Re-verifies the current password (via sign-in) before setting a new one,
 * then signs out every other device. Rate-limited per person and per
 * network, so the current password cannot be guessed here.
 */
export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const t = await getDictionary();
  const currentPassword = String(formData.get("current_password") ?? "");
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!currentPassword || !newPassword) {
    return { error: t.account.password.fillAll };
  }
  if (newPassword !== confirmPassword) {
    return { error: t.account.password.mismatch };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: t.common.signedOut };

  if (
    !(await allow(`pwchange:${user.id}`, 5, 900)) ||
    !(await allow(`pwchange:${await clientKey()}`, 10, 900))
  ) {
    return { error: await tooMany() };
  }
  if (newPassword === currentPassword) return { error: t.account.password.samePassword };
  const problem = await passwordProblem(newPassword);
  if (problem) return { error: problem };

  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (reauthError) {
    if (reauthError.status === 429) return { error: await tooMany() };
    return { error: t.account.password.wrongCurrent };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    if (error.code === "same_password") return { error: t.account.password.samePassword };
    if (error.code === "weak_password") return { error: t.auth.errors.passwordRules };
    if (error.status === 429) return { error: await tooMany() };
    return { error: t.account.password.failed };
  }

  // This device keeps the session it just made; every other one is signed out.
  await supabase.auth.signOut({ scope: "others" });
  return { done: true };
}
