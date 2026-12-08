import "server-only";
import crypto from "crypto";
import { getDictionary } from "@/i18n/server";

/**
 * Password rules, the same wherever a password is set (sign-up, reset,
 * change): at least 8 characters (at most 72, the most Supabase Auth keeps),
 * at least one letter and one number, and not a password known from data
 * breaches.
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

/** The rule part that can be checked instantly (also mirrored in the screens). */
export function meetsPasswordRules(password: string): boolean {
  return (
    password.length >= PASSWORD_MIN &&
    password.length <= PASSWORD_MAX &&
    /\p{L}/u.test(password) &&
    /\p{N}/u.test(password)
  );
}

/**
 * True when the password appears in Have I Been Pwned's list of breached
 * passwords. Uses the free range API with k-anonymity: only the first five
 * characters of the SHA-1 hash leave the server, and padding hides the size
 * of the answer. If the check cannot run (timeout, outage), returns false so
 * nobody is blocked from signing up because of it.
 */
export async function isBreachedPassword(password: string): Promise<boolean> {
  try {
    const hash = crypto.createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true", "User-Agent": "Sewa-password-check" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const body = await res.text();
    for (const line of body.split("\n")) {
      const [candidate, count] = line.trim().split(":");
      // Padding lines have a count of 0 and are not real breaches.
      if (candidate === suffix && Number(count) > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * The translated problem with a new password, or null when it may be used.
 * Checks the rules first, then the breach list.
 */
export async function passwordProblem(password: string): Promise<string | null> {
  const t = await getDictionary();
  if (password.length < PASSWORD_MIN) return t.auth.errors.passwordShort;
  if (password.length > PASSWORD_MAX) return t.auth.errors.passwordLong;
  if (!meetsPasswordRules(password)) return t.auth.errors.passwordRules;
  if (await isBreachedPassword(password)) return t.auth.errors.passwordBreached;
  return null;
}
