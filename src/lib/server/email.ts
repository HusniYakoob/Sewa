import "server-only";
import {
  EMAIL_BANNERS,
  bannerFor,
  emailBase,
  emailButton,
  emailCode,
  emailHello,
  emailLead,
  emailNote,
  emailPanel,
  emailRows,
  emailTitle,
  escapeHtml,
} from "@/lib/email/layout";

const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://sewa-two.vercel.app").replace(/\/$/, "");

/**
 * Send one email through Resend (resend.com), using its HTTP API directly.
 * Set in Vercel: RESEND_API_KEY, and EMAIL_FROM as "Sewa <notifications@your-domain>"
 * once the domain is verified in Resend. Without a key nothing is sent and the
 * caller is told why, so the app never breaks because email is not set up.
 */
export async function sendEmail(msg: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "RESEND_API_KEY is not set" };
  const from = process.env.EMAIL_FROM || "Sewa <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Email failed" };
  }
}

/**
 * Every app email in the shared layout (src/lib/email/layout.ts): an optional
 * picture, the logo, a greeting, the heading, the message, then an optional
 * code or table of amounts, one full-width button and a note. Every value is
 * escaped here, because names and service titles are typed by people.
 */
export function emailLayout(opts: {
  lang: string;
  hello: string;
  title: string;
  body: string;
  buttonLabel: string;
  buttonUrl: string;
  /** Small print under the button: what to do if this was not you, and so on. */
  footer: string;
  /** A code to type in, shown large. */
  code?: string;
  /** Label and value rows; the last one is the total when totalLast is set. */
  rows?: Array<[string, string]>;
  totalLast?: boolean;
  banner?: keyof typeof EMAIL_BANNERS;
  /** Why this email came, under the card. */
  reason?: string;
}): { html: string; text: string } {
  const site = SITE();
  const e = (s: string) => escapeHtml(s);
  const content = [
    opts.hello.trim() ? emailHello(e(opts.hello)) : "",
    emailTitle(e(opts.title)),
    emailLead(e(opts.body)),
    opts.code ? emailCode(e(opts.code)) : "",
    opts.rows?.length ? emailPanel(emailRows(opts.rows.map(([k, v]) => [e(k), e(v)]), opts.totalLast)) : "",
    emailButton(e(opts.buttonUrl), e(opts.buttonLabel), opts.footer ? 20 : 0),
    opts.footer ? emailNote(e(opts.footer)) : "",
  ].join("\n");
  const html = emailBase({
    site,
    lang: opts.lang,
    title: e(opts.title),
    preheader: e(opts.body.length > 110 ? `${opts.body.slice(0, 107)}...` : opts.body),
    content,
    banner: opts.banner ? bannerFor(site, opts.banner) : undefined,
    reason: opts.reason ? e(opts.reason) : undefined,
  });
  const text = [
    opts.hello,
    opts.title,
    opts.body,
    opts.code ? `\n    ${opts.code}\n` : "",
    ...(opts.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    `${opts.buttonLabel}: ${opts.buttonUrl}`,
    opts.footer,
    opts.reason ?? "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return { html, text: `${text}\n` };
}
