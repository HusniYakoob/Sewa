import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile, SellerProfile } from "./supabase/types";

/**
 * The signed-in user's profile, or null if not authenticated. Each of these
 * runs at most once per page request (React cache), however many parts of the
 * page ask for it.
 * Phone and email are private columns that browsers cannot read (0012), so
 * the server reads the person's own row with the service role, scoped to the
 * id Supabase Auth has just verified.
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const user = await getAuthUser();
  if (!user) return null;
  const { data } = await createAdminClient()
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  return data as Profile | null;
});

/** The signed-in seller's seller_profile, or null. */
export const getCurrentSellerProfile = cache(async (): Promise<SellerProfile | null> => {
  const user = await getAuthUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("seller_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  return data;
});

/** Only same-site paths may be used as a redirect target ("/home", not "//x" or "@x"). */
export function safeNext(next: string | null | undefined, fallback = "/home"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
