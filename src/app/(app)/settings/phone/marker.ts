import "server-only";
import { allow } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Phone change marker. When someone adds or changes the number on their
 * account, Supabase Auth sends the code through the Send SMS hook with the
 * account's current number in `user.phone` and the new one in
 * `user.new_phone`. The hook cannot tell a phone change from a sign-in code,
 * so the server leaves a short-lived marker just before asking Supabase to
 * send it, and the hook sends to `new_phone` only when the marker is there.
 * (A sign-in code is never sent to an unconfirmed number.)
 *
 * The marker is a row in public.rate_limits (server-only table), kept for
 * up to 20 minutes.
 */
function markerKey(userId: string, phone: string): string {
  return `phonechange:${userId}:${phone.replace(/\D/g, "")}`;
}

export async function markPhoneChange(userId: string, phone: string): Promise<void> {
  await allow(markerKey(userId, phone), 1000, 600);
}

/** Used by the Send SMS hook: is this new number one the account owner asked for just now? */
export async function isExpectedPhoneChange(userId: string, phone: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    const { data } = await createAdminClient()
      .from("rate_limits")
      .select("key")
      .eq("key", markerKey(userId, phone))
      .gte("window_start", since)
      .limit(1);
    return Boolean(data && data.length > 0);
  } catch {
    return false;
  }
}
