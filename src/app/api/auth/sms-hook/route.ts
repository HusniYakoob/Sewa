import crypto from "crypto";
import { NextResponse } from "next/server";
import { sendSms } from "@/lib/server/sms";
import { isExpectedPhoneChange } from "@/app/(app)/settings/phone/marker";

export const runtime = "nodejs";

/**
 * Supabase Auth "Send SMS" hook. When someone asks for a sign-in code,
 * Supabase calls this endpoint with the phone number and the code, signed
 * with the hook secret (Standard Webhooks). We check the signature and the
 * timestamp, then send the text through our Sri Lankan SMS gateway (Text.lk).
 *
 * Set up: Supabase, Authentication, Hooks, Send SMS hook, type HTTPS, URL
 * https://<your site>/api/auth/sms-hook. Copy the secret it shows into
 * Vercel as SEND_SMS_HOOK_SECRET.
 */
const TOLERANCE_SECONDS = 5 * 60;

function hookError(status: number, message: string) {
  return NextResponse.json({ error: { http_code: status, message } }, { status });
}

function verify(payload: string, headers: Headers): boolean {
  const raw = process.env.SEND_SMS_HOOK_SECRET ?? "";
  const secret = raw.replace(/^v1,/, "").replace(/^whsec_/, "");
  if (!secret) return false;
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!id || !timestamp || !signatures) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > TOLERANCE_SECONDS) return false;

  const expected = crypto
    .createHmac("sha256", Buffer.from(secret, "base64"))
    .update(`${id}.${timestamp}.${payload}`)
    .digest();
  return signatures.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const given = Buffer.from(sig, "base64");
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
}

export async function POST(req: Request) {
  const payload = await req.text();
  if (!verify(payload, req.headers)) return hookError(401, "Invalid signature");

  let phone = "";
  let otp = "";
  try {
    const body = JSON.parse(payload) as {
      user?: { id?: string; phone?: string; new_phone?: string };
      sms?: { otp?: string };
    };
    phone = String(body.user?.phone ?? "");
    otp = String(body.sms?.otp ?? "");
    // Adding or changing a number (Settings > Phone Number): Supabase puts the
    // new number in new_phone. Send there only when the account owner asked
    // for exactly this number moments ago (server-side marker), so a sign-in
    // code never goes to a number nobody has confirmed.
    const newPhone = String(body.user?.new_phone ?? "");
    if (
      newPhone &&
      body.user?.id &&
      newPhone.replace(/\D/g, "") !== phone.replace(/\D/g, "") &&
      (await isExpectedPhoneChange(body.user.id, newPhone))
    ) {
      phone = newPhone;
    }
  } catch {
    return hookError(400, "Invalid payload");
  }
  if (!/^\d{4,8}$/.test(otp) || !phone) return hookError(400, "Invalid payload");

  const result = await sendSms(
    phone.startsWith("+") ? phone : `+${phone}`,
    `Your Sewa code is ${otp}. Do not share this code with anyone. Sewa will never ask for it.`,
  );
  if (!result.ok) return hookError(500, result.error ?? "SMS failed");
  return NextResponse.json({});
}
