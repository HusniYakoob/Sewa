"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, isLocale } from "@/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The language switch on Welcome and the first setup step: keeps the
 * choice in the language cookie and, once there is an account, on the
 * profile, so emails and text messages use it too.
 */
export async function chooseLanguage(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (user) await createAdminClient().from("profiles").update({ locale }).eq("id", user.id);
}
