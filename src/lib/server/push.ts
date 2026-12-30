import "server-only";
import crypto from "crypto";
import http2 from "http2";

/**
 * Push notifications to the Sewa phone apps (docs/PHONE_APPS.md).
 *
 * Android: Firebase Cloud Messaging (HTTP v1), with a Firebase service
 * account in FCM_SERVICE_ACCOUNT (its JSON, as Firebase downloads it, or the
 * same in base64).
 * iPhone: straight to Apple (APNs), with an Apple push key: APNS_KEY (the
 * .p8 file's text), APNS_KEY_ID and APNS_TEAM_ID. APNS_BUNDLE_ID defaults to
 * lk.sewa.app; APNS_SANDBOX=1 sends to Apple's test servers (builds run
 * from Xcode).
 *
 * Both are signed with Node's own crypto: no extra package. Without the
 * keys nothing is sent, and the outbox marks the row "push not set up".
 */

export type PushPlatform = "android" | "ios";
export type PushMessage = { title: string; body: string; link: string; tag?: string };
/** gone: the phone no longer accepts this token (app removed, signed out); delete it. */
export type PushResult = { ok: true } | { ok: false; gone: boolean; error: string };

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/* ------------------------------------------------------------------ FCM */

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FCM_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const sa = JSON.parse(json) as Partial<ServiceAccount>;
    if (!sa.project_id || !sa.client_email || !sa.private_key) return null;
    return { project_id: sa.project_id, client_email: sa.client_email, private_key: sa.private_key };
  } catch {
    return null;
  }
}

let fcmToken: { value: string; until: number } | null = null;

/** A Google access token for FCM, kept for most of its hour. */
async function fcmAccessToken(sa: ServiceAccount): Promise<string> {
  if (fcmToken && fcmToken.until > Date.now()) return fcmToken.value;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signature = crypto.sign("RSA-SHA256", Buffer.from(`${head}.${claims}`), sa.private_key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64url(signature)}`,
    }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!res.ok || !body.access_token) throw new Error(`Google sign-in for FCM failed (${res.status})`);
  fcmToken = { value: body.access_token, until: Date.now() + Math.max(60, (body.expires_in ?? 3600) - 300) * 1000 };
  return body.access_token;
}

async function sendFcm(sa: ServiceAccount, token: string, m: PushMessage): Promise<PushResult> {
  const access = await fcmAccessToken(sa);
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: m.title, body: m.body },
        data: { link: m.link },
        android: {
          priority: "high",
          notification: {
            channel_id: "sewa",
            ...(m.tag ? { tag: m.tag } : {}),
          },
        },
      },
    }),
    cache: "no-store",
  });
  if (res.ok) return { ok: true };
  const text = await res.text().catch(() => "");
  // UNREGISTERED: the app was removed or the token replaced. A token FCM
  // cannot read at all comes back as INVALID_ARGUMENT naming the token.
  const gone = res.status === 404 || /UNREGISTERED|registration token/i.test(text);
  if (res.status === 401) fcmToken = null;
  return { ok: false, gone, error: `FCM ${res.status}` };
}

/* ----------------------------------------------------------------- APNs */

type ApnsKey = { key: string; keyId: string; teamId: string; bundleId: string; host: string };

function apnsKey(): ApnsKey | null {
  const key = process.env.APNS_KEY?.trim();
  const keyId = process.env.APNS_KEY_ID?.trim();
  const teamId = process.env.APNS_TEAM_ID?.trim();
  if (!key || !keyId || !teamId) return null;
  return {
    // Vercel keeps line breaks, but a key pasted on one line has "\n" instead.
    key: key.includes("\\n") ? key.replace(/\\n/g, "\n") : key,
    keyId,
    teamId,
    bundleId: process.env.APNS_BUNDLE_ID?.trim() || "lk.sewa.app",
    host: process.env.APNS_SANDBOX === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com",
  };
}

let apnsJwt: { value: string; until: number } | null = null;

/** Apple's provider token: signed with the push key, reused for up to 50 minutes. */
function apnsToken(k: ApnsKey): string {
  if (apnsJwt && apnsJwt.until > Date.now()) return apnsJwt.value;
  const head = b64url(JSON.stringify({ alg: "ES256", kid: k.keyId }));
  const claims = b64url(JSON.stringify({ iss: k.teamId, iat: Math.floor(Date.now() / 1000) }));
  const signature = crypto.sign("sha256", Buffer.from(`${head}.${claims}`), { key: k.key, dsaEncoding: "ieee-p1363" });
  const value = `${head}.${claims}.${b64url(signature)}`;
  apnsJwt = { value, until: Date.now() + 50 * 60_000 };
  return value;
}

function sendApns(k: ApnsKey, token: string, m: PushMessage): Promise<PushResult> {
  if (!/^[0-9a-fA-F]{32,200}$/.test(token)) return Promise.resolve({ ok: false, gone: true, error: "APNs bad token" });
  const payload = JSON.stringify({
    aps: { alert: { title: m.title, body: m.body }, sound: "default", ...(m.tag ? { "thread-id": m.tag } : {}) },
    link: m.link,
  });
  return new Promise((resolve) => {
    let settled = false;
    const done = (r: PushResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      client.close();
      resolve(r);
    };
    const client = http2.connect(k.host);
    const timer = setTimeout(() => done({ ok: false, gone: false, error: "APNs timeout" }), 10_000);
    client.on("error", (e) => done({ ok: false, gone: false, error: `APNs ${e.message}` }));
    const req = client.request({
      ":method": "POST",
      ":path": `/3/device/${token}`,
      authorization: `bearer ${apnsToken(k)}`,
      "apns-topic": k.bundleId,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });
    let status = 0;
    let body = "";
    req.on("response", (h) => {
      status = Number(h[":status"] ?? 0);
    });
    req.setEncoding("utf8");
    req.on("data", (c: string) => {
      body += c;
    });
    req.on("end", () => {
      if (status === 200) return done({ ok: true });
      const reason = (() => {
        try {
          return String((JSON.parse(body) as { reason?: string }).reason ?? "");
        } catch {
          return "";
        }
      })();
      if (status === 403 && reason === "ExpiredProviderToken") apnsJwt = null;
      const gone = status === 410 || reason === "BadDeviceToken" || reason === "Unregistered" || reason === "DeviceTokenNotForTopic";
      done({ ok: false, gone, error: `APNs ${status} ${reason}`.trim() });
    });
    req.on("error", (e) => done({ ok: false, gone: false, error: `APNs ${e.message}` }));
    req.end(payload);
  });
}

/* ---------------------------------------------------------------- shared */

/** Whether pushes can go to this kind of phone at all (keys are set). */
export function pushReady(platform: PushPlatform): boolean {
  return platform === "android" ? serviceAccount() !== null : apnsKey() !== null;
}

/** Send one notification to one phone. Never throws. */
export async function sendPush(platform: PushPlatform, token: string, m: PushMessage): Promise<PushResult> {
  const message: PushMessage = {
    title: m.title.slice(0, 120),
    body: m.body.length > 240 ? `${m.body.slice(0, 237).trimEnd()}...` : m.body,
    link: m.link.startsWith("/") && !m.link.startsWith("//") ? m.link : "/notifications",
    tag: m.tag,
  };
  try {
    if (platform === "android") {
      const sa = serviceAccount();
      return sa ? await sendFcm(sa, token, message) : { ok: false, gone: false, error: "push not set up" };
    }
    const k = apnsKey();
    return k ? await sendApns(k, token, message) : { ok: false, gone: false, error: "push not set up" };
  } catch (e) {
    return { ok: false, gone: false, error: e instanceof Error ? e.message.slice(0, 200) : "push failed" };
  }
}
