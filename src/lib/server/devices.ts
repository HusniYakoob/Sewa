import "server-only";
import crypto from "crypto";
import { after } from "next/server";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "./guards";
import { notify } from "./notify";

/** What a user agent says about the device: proper names, not translated. */
export interface DeviceInfo {
  /** "Chrome", "Safari", ... or null when unknown. */
  browser: string | null;
  /** "Android", "iPhone", "Windows", ... or null when unknown. */
  os: string | null;
  form: "phone" | "tablet" | "computer";
}

/**
 * Read the browser and system from a user agent. Only families, never
 * versions, so a browser update is not a new device.
 */
export function parseUserAgent(ua: string | null | undefined): DeviceInfo {
  const s = (ua ?? "").slice(0, 512);

  let os: string | null = null;
  if (/iPhone|iPod/.test(s)) os = "iPhone";
  else if (/iPad/.test(s)) os = "iPad";
  else if (/Android/.test(s)) os = "Android";
  else if (/Windows/.test(s)) os = "Windows";
  else if (/CrOS/.test(s)) os = "ChromeOS";
  else if (/Macintosh|Mac OS X/.test(s)) os = "Mac";
  else if (/Linux/.test(s)) os = "Linux";

  let browser: string | null = null;
  if (/EdgA?\/|EdgiOS\//.test(s)) browser = "Edge";
  else if (/OPR\/|OPiOS\/|Opera/.test(s)) browser = "Opera";
  else if (/SamsungBrowser\//.test(s)) browser = "Samsung Internet";
  else if (/FxiOS\/|Firefox\//.test(s)) browser = "Firefox";
  else if (/CriOS\/|Chrome\/|Chromium\//.test(s)) browser = "Chrome";
  else if (/Safari\//.test(s) || (/AppleWebKit\//.test(s) && (os === "iPhone" || os === "iPad"))) {
    browser = "Safari";
  }

  const form: DeviceInfo["form"] =
    os === "iPad" || (os === "Android" && !/Mobile/.test(s))
      ? "tablet"
      : os === "iPhone" || os === "Android" || /Mobile/.test(s)
        ? "phone"
        : "computer";
  return { browser, os, form };
}

/** The same device kind always gives the same hash (per person, in known_devices). */
export function deviceHash(info: DeviceInfo): string {
  const key = ["v1", info.browser ?? "?", info.os ?? "?", info.form].join("|").toLowerCase();
  return crypto.createHash("sha256").update(key).digest("hex");
}

/**
 * A device name in the reader's language: "Chrome on Android" when both are
 * known, the one that is known otherwise, or the "unknown device" words.
 */
export function deviceLabel(
  info: Pick<DeviceInfo, "browser" | "os">,
  words: { device: string; unknownDevice: string },
): string {
  if (info.browser && info.os) {
    return words.device.replace("{browser}", info.browser).replace("{os}", info.os);
  }
  return info.os ?? info.browser ?? words.unknownDevice;
}

/** A place header from the host, decoded and kept short; null when absent. */
function placeHeader(value: string | null): string | null {
  if (!value) return null;
  try {
    const v = Array.from(decodeURIComponent(value))
      .filter((c) => c.charCodeAt(0) >= 32 && c !== "<" && c !== ">")
      .join("")
      .trim();
    return v ? v.slice(0, 80) : null;
  } catch {
    return null;
  }
}

/**
 * Called after every successful sign-in (password, email code, phone code,
 * Google, sign-up verification). Records the kind of device and, when it is
 * one this person has not used before (and not their very first), sends a
 * "New sign-in" notice by app and email. Never throws: a failure here must
 * not block signing in. The database work runs after the response is sent.
 */
export async function recordSignIn(): Promise<void> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    const userId = typeof claims?.sub === "string" && isUuid(claims.sub) ? claims.sub : null;
    if (!userId) return;
    const sessionId =
      typeof claims?.session_id === "string" && isUuid(claims.session_id) ? claims.session_id : null;

    const h = await headers();
    const ua = h.get("user-agent");
    const city = placeHeader(h.get("x-vercel-ip-city"));
    const countryRaw = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
    const country = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : null;

    const work = () => saveDevice({ userId, sessionId, ua, city, country });
    try {
      after(work);
    } catch {
      await work();
    }
  } catch {
    // Signing in carries on without the device record.
  }
}

async function saveDevice(opts: {
  userId: string;
  sessionId: string | null;
  ua: string | null;
  city: string | null;
  country: string | null;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const info = parseUserAgent(opts.ua);
    const hash = deviceHash(info);
    const now = new Date().toISOString();
    const latest = {
      city: opts.city,
      country: opts.country,
      last_session_id: opts.sessionId,
      last_seen_at: now,
    };

    const { data: rows, error } = await admin
      .from("known_devices")
      .select("device_hash")
      .eq("user_id", opts.userId)
      .limit(100);
    if (error) return;
    const known = (rows ?? []) as { device_hash: string }[];

    if (known.some((r) => r.device_hash === hash)) {
      await admin.from("known_devices").update(latest).eq("user_id", opts.userId).eq("device_hash", hash);
      return;
    }

    const { error: insertError } = await admin.from("known_devices").insert({
      user_id: opts.userId,
      device_hash: hash,
      label: deviceLabel(info, { device: "{browser} on {os}", unknownDevice: "Unknown Device" }),
      browser: info.browser,
      os: info.os,
      first_seen_at: now,
      ...latest,
    });
    // A clash means another sign-in recorded this device a moment ago.
    if (insertError) return;
    // The very first device is the account being set up, not a new sign-in.
    if (known.length === 0) return;

    await notify(opts.userId, "new_sign_in", {
      link: "/settings/devices",
      data: { browser: info.browser, os: info.os, city: opts.city, country: opts.country, at: now },
    });
  } catch {
    // Never throws.
  }
}
