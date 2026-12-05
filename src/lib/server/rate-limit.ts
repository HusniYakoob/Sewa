import "server-only";
import crypto from "crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/i18n/server";

/**
 * Fixed-window rate limit kept in the database (public.hit_rate_limit), so it
 * holds across serverless instances. Returns true when the call is allowed.
 * Fails open if the database cannot be reached, so an outage of this check
 * never locks everyone out; the database rules still apply either way.
 */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}

/** A hashed form of the caller's network address, so no readable address is stored. */
export async function clientKey(): Promise<string> {
  const h = await headers();
  const ip =
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return crypto
    .createHash("sha256")
    .update(`${ip}|${process.env.RATE_LIMIT_SALT ?? "sewa"}`)
    .digest("hex")
    .slice(0, 32);
}

/** "Too many attempts" in the person's language. */
export async function tooMany(): Promise<string> {
  return (await getDictionary()).common.tooMany;
}
