import "server-only";
import crypto from "crypto";
import { cookies, headers } from "next/headers";

/**
 * Cloudflare Turnstile (free bot check) on the sign-in forms.
 *
 * The browser widget (src/components/turnstile.tsx) puts a one-time token in
 * the hidden field `cf-turnstile-response`; the server action checks it here
 * with Cloudflare before doing anything that sends a message or tries a
 * password. When the keys are not set (local work, or before the owner adds
 * them in Vercel) the check is skipped, so nothing stops working.
 */
const SECRET = process.env.TURNSTILE_SECRET_KEY ?? "";
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** True only when both keys are set (the widget shows and the check runs). */
export function turnstileEnabled(): boolean {
  return Boolean(SECRET && SITE_KEY);
}

async function callerIp(): Promise<string | undefined> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
}

/**
 * Checks the Turnstile token sent with a form. Returns true when the check
 * passes or is switched off. A missing or rejected token fails. If Cloudflare
 * itself cannot be reached, the request is let through (rate limits still
 * apply), so an outage there does not lock everyone out.
 */
export async function verifyTurnstile(formData: FormData): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  const token = String(formData.get("cf-turnstile-response") ?? "");
  if (!token || token.length > 2048) return false;

  const body = new URLSearchParams({ secret: SECRET, response: token });
  const ip = await callerIp();
  if (ip) body.set("remoteip", ip);

  let res: Response;
  try {
    res = await fetch(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
  } catch {
    return true;
  }
  if (!res.ok) return res.status >= 500;
  try {
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/*
 * Resend pass. "Resend Code" buttons sit on the code screens, which have no
 * widget. So that a script cannot skip the check by calling resend directly,
 * passing the check on the first request leaves a signed, short-lived cookie
 * for that one phone number or email, and the resend actions ask for it.
 * When Turnstile is off, every resend is allowed (rate limits still apply).
 */
const PASS_COOKIE = "sewa-human";
const PASS_SECONDS = 20 * 60;

function sign(value: string): string {
  return crypto.createHmac("sha256", SECRET).update(value).digest("base64url");
}

/** Remember for 20 minutes that this browser passed the check for `scope` (for example "sms:+9477..."). */
export async function grantResendPass(scope: string): Promise<void> {
  if (!turnstileEnabled()) return;
  const exp = Math.floor(Date.now() / 1000) + PASS_SECONDS;
  const payload = `${Buffer.from(scope).toString("base64url")}.${exp}`;
  (await cookies()).set(PASS_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PASS_SECONDS,
  });
}

/** True when this browser passed the check for `scope` in the last 20 minutes (or the check is off). */
export async function hasResendPass(scope: string): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  const raw = (await cookies()).get(PASS_COOKIE)?.value ?? "";
  const [scopePart, expPart, sig] = raw.split(".");
  if (!scopePart || !expPart || !sig) return false;
  const expected = sign(`${scopePart}.${expPart}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  if (Number(expPart) < Date.now() / 1000) return false;
  return Buffer.from(scopePart, "base64url").toString() === scope;
}
