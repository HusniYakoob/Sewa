import "server-only";
import crypto from "crypto";

/**
 * Sri Lankan NIC numbers come in two formats: the old one (9 digits and a
 * letter, for example 851234567V) and the new one (12 digits, for example
 * 198512304567). Both are turned into the 12-digit form before hashing, so
 * one person cannot register twice by using each format.
 *
 * The number itself is never stored. We keep a keyed hash (HMAC-SHA256 with
 * NIC_HASH_SECRET, held only in Vercel) to catch duplicates and banned
 * people, and the last 4 digits for support.
 */
export function normaliseNic(raw: string): string | null {
  const s = raw.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[VX]$/.test(s)) {
    const d = s.slice(0, 9);
    return `19${d.slice(0, 5)}0${d.slice(5)}`;
  }
  if (/^\d{12}$/.test(s)) return s;
  return null;
}

export function nicHash(normalised: string): string | null {
  const secret = process.env.NIC_HASH_SECRET;
  if (!secret || secret.length < 32) return null;
  return crypto.createHmac("sha256", secret).update(`nic:${normalised}`).digest("hex");
}

export function nicLast4(normalised: string): string {
  return normalised.slice(-4);
}
