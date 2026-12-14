import "server-only";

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

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * The one email layout, in the Design V2 look (ink on a warm off-white page). Table-based so it holds up in every email app. Every value
 * put into it is escaped, because names and service titles are typed by people.
 */
export function emailLayout(opts: {
  lang: string;
  hello: string;
  title: string;
  body: string;
  buttonLabel: string;
  buttonUrl: string;
  footer: string;
  bannerUrl?: string;
}): { html: string; text: string } {
  const e = {
    hello: escapeHtml(opts.hello),
    title: escapeHtml(opts.title),
    body: escapeHtml(opts.body),
    button: escapeHtml(opts.buttonLabel),
    url: escapeHtml(opts.buttonUrl),
    footer: escapeHtml(opts.footer),
  };
  const banner = opts.bannerUrl
    ? `<img src="${escapeHtml(opts.bannerUrl)}" width="456" alt="" style="display:block;width:100%;max-width:456px;height:auto;margin:0 0 24px;border:0;border-radius:10px;">`
    : "";
  const font = "'Inter','Noto Sans Sinhala','Noto Sans Tamil',system-ui,-apple-system,'Segoe UI',Arial,sans-serif";
  const html = `<!doctype html>
<html lang="${escapeHtml(opts.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e.title}</title></head>
<body style="margin:0;padding:0;background:#f6f6f6;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f6f6f6;"><tr><td align="center" style="padding:32px 16px;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e2e2;border-radius:14px;">
<tr><td style="padding:32px;font-family:${font};color:#0e0f0c;">
<p style="margin:0 0 24px;font-size:24px;font-weight:800;letter-spacing:-1.5px;color:#103b28;">sewa</p>
${banner}
<p style="margin:0 0 8px;font-size:14px;color:#454745;">${e.hello}</p>
<h1 style="margin:0 0 12px;font-size:21px;line-height:1.35;font-weight:600;letter-spacing:-0.3px;">${e.title}</h1>
<p style="margin:0 0 28px;font-size:15px;line-height:1.65;">${e.body}</p>
<a href="${e.url}" style="display:inline-block;background:#91ec67;color:#103b28;text-decoration:none;font-weight:600;font-size:15px;padding:14px 24px;border-radius:999px;">${e.button}</a>
<p style="margin:32px 0 0;font-size:12px;line-height:1.6;color:#454745;">${e.footer}</p>
</td></tr></table>
<p style="margin:16px 0 0;font-family:${font};font-size:11px;color:#454745;">Sewa · Half Motion</p>
</td></tr></table>
</body></html>`;
  const text = `${opts.hello}\n\n${opts.title}\n\n${opts.body}\n\n${opts.buttonLabel}: ${opts.buttonUrl}\n\n${opts.footer}\n`;
  return { html, text };
}
