import "server-only";

/**
 * Send one text message through a Sri Lankan SMS gateway.
 * Default provider: Text.lk (SMS_PROVIDER=textlk), set with TEXTLK_API_TOKEN
 * and TEXTLK_SENDER_ID in Vercel. Text.lk does not allow its demo sender
 * (TextLKDemo) for sign-in codes, so an approved sender ID is needed first.
 * Notify.lk (SMS_PROVIDER=notifylk) is kept as a fallback. Another provider
 * can be added here without touching the sign-in code.
 */
export async function sendSms(toE164: string, message: string): Promise<{ ok: boolean; error?: string }> {
  const provider = process.env.SMS_PROVIDER ?? "textlk";
  const to = toE164.replace(/^\+/, "");
  if (!/^94\d{9}$/.test(to)) return { ok: false, error: "Only Sri Lankan mobile numbers are supported." };

  if (provider === "textlk") {
    const token = process.env.TEXTLK_API_TOKEN;
    const senderId = process.env.TEXTLK_SENDER_ID;
    if (!token || !senderId) return { ok: false, error: "SMS is not set up." };
    try {
      const res = await fetch("https://app.text.lk/api/v3/sms/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ recipient: to, sender_id: senderId, type: "plain", message }),
        signal: AbortSignal.timeout(8000),
      });
      const json = (await res.json().catch(() => null)) as { status?: string | boolean } | null;
      // Text.lk's documentation shows both "success" and true as the success value.
      const ok = res.ok && (json?.status === "success" || json?.status === true);
      return ok ? { ok: true } : { ok: false, error: "The SMS gateway refused the message." };
    } catch {
      return { ok: false, error: "The SMS gateway could not be reached." };
    }
  }

  if (provider === "notifylk") {
    const userId = process.env.NOTIFY_LK_USER_ID;
    const apiKey = process.env.NOTIFY_LK_API_KEY;
    const senderId = process.env.NOTIFY_LK_SENDER_ID ?? "NotifyDEMO";
    if (!userId || !apiKey) return { ok: false, error: "SMS is not set up." };
    const body = new URLSearchParams({ user_id: userId, api_key: apiKey, sender_id: senderId, to, message });
    try {
      const res = await fetch("https://app.notify.lk/api/v1/send", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(8000),
      });
      const json = (await res.json().catch(() => null)) as { status?: string } | null;
      if (!res.ok || json?.status !== "success") return { ok: false, error: "The SMS gateway refused the message." };
      return { ok: true };
    } catch {
      return { ok: false, error: "The SMS gateway could not be reached." };
    }
  }
  return { ok: false, error: "Unknown SMS provider." };
}
