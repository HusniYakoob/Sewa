"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/i18n/server";

export interface ChangePasswordState {
  error?: string;
}

/** Re-verifies the current password (via sign-in) before setting a new one. */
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
  if (newPassword.length < 8) {
    return { error: t.account.password.tooShort };
  }
  if (newPassword !== confirmPassword) {
    return { error: t.account.password.mismatch };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: t.common.signedOut };

  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (reauthError) return { error: t.account.password.wrongCurrent };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { error: error.code === "same_password" ? t.account.password.samePassword : t.account.password.failed };
  }

  redirect("/settings");
}
