/** Invite codes: six letters and digits, without 0, O, 1 and I. */
export const REF_COOKIE = "sewa_ref";
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

export function cleanCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return CODE_RE.test(code) ? code : null;
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");
}

export function inviteLink(code: string): string {
  return `${siteUrl()}/r/${code}`;
}
