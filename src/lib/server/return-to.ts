import "server-only";
import { cookies } from "next/headers";
import { safeNext } from "@/lib/auth";

/** Set by /login/next when a visitor taps something that needs an account. */
export const RETURN_COOKIE = "sewa_return";

/**
 * Where to go after signing in: the page a visitor was on when they tapped
 * Sign In or Book (kept for 30 minutes), otherwise the fallback. Read once.
 */
export async function takeReturnTo(fallback = "/home"): Promise<string> {
  const jar = await cookies();
  const saved = jar.get(RETURN_COOKIE)?.value;
  if (!saved) return fallback;
  jar.delete(RETURN_COOKIE);
  return safeNext(saved, fallback);
}
