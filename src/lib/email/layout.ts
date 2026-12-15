/**
 * One layout and one set of building blocks for every Sewa email: the app's
 * notices, codes and receipts, and the sign-in emails Supabase sends (built
 * from this file by scripts/auth-emails.mts into supabase/templates).
 *
 * Changing anything here changes those three sign-in emails too, but only once
 * the script is run again and the files are pasted into Supabase by hand
 * (Authentication, Emails, Templates). Say so to the owner in the same reply.
 *
 * The measure is the 32px gutter: the card's padding on every side and the
 * rhythm everything else hangs off. An email can open with a picture across
 * the top of the card; the logo sits under it, centred, with a clear gap
 * before the headline.
 *
 * Emails compose these helpers rather than writing their own markup, so type
 * sizes, spacing and the button stay the same in every one. The helpers take
 * HTML: escape anything a person typed with escapeHtml before passing it in.
 *
 * No path aliases and no server-only import here, so the script can load it.
 */

const GUTTER = 32;

/** Email apps rarely load web fonts, so the system stack catches everyone. */
export const EMAIL_FONT =
  "'Inter','Noto Sans Sinhala','Noto Sans Tamil',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

/**
 * The app's light palette. Body text is near-black; the quiet greys are kept
 * for notes and the footer and still clear 4.5:1 on their background.
 */
const C = {
  page: "#f2f3ef",
  card: "#ffffff",
  panel: "#f4f7f0",
  border: "#e2e5dd",
  title: "#0e0f0c",
  body: "#2b2d29",
  muted: "#454745",
  faint: "#5c5f5a",
  forest: "#163300",
  lime: "#9fe870",
};

export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** "Hello Nimal," above the heading. */
export function emailHello(text: string): string {
  return `<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:${C.muted};text-align:left;">${text}</p>`;
}

/** The heading. One per email. */
export function emailTitle(text: string): string {
  return `<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;font-weight:700;letter-spacing:-0.3px;color:${C.title};text-align:left;">${text}</h1>`;
}

/** The sentence under the heading. */
export function emailLead(text: string, marginBottom = 24): string {
  return `<p style="margin:0 0 ${marginBottom}px;font-size:15px;line-height:1.65;color:${C.body};text-align:left;">${text}</p>`;
}

/** An ordinary paragraph. */
export function emailBody(text: string, marginBottom = 24): string {
  return `<p style="margin:0 0 ${marginBottom}px;font-size:14px;line-height:1.7;color:${C.body};text-align:left;">${text}</p>`;
}

/** Small print under the button. */
export function emailNote(text: string, marginBottom = 0): string {
  return `<p style="margin:0 0 ${marginBottom}px;font-size:12px;line-height:1.7;color:${C.faint};text-align:left;">${text}</p>`;
}

/** Small uppercase label above a panel. */
export function emailLabel(text: string): string {
  return `<p style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${C.muted};text-align:left;">${text}</p>`;
}

/** The one surface used for grouped information. */
export function emailPanel(inner: string, marginBottom = 24): string {
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0 0 ${marginBottom}px;">
  <tr><td bgcolor="${C.panel}" style="background-color:${C.panel};border:1px solid ${C.border};border-radius:12px;padding:20px;text-align:left;">${inner}</td></tr>
</table>`;
}

/** Label and value rows, for anything receipt-shaped. The last row can be bold, for a total. */
export function emailRows(rows: Array<[string, string]>, boldLast = false): string {
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
  ${rows
    .map(([k, v], i) => {
      const last = boldLast && i === rows.length - 1;
      const top = i === 0 ? 0 : last ? 12 : 10;
      const line = last
        ? `<tr><td colspan="2" style="padding:12px 0 0;border-bottom:1px solid ${C.border};font-size:0;line-height:0;">&nbsp;</td></tr>`
        : "";
      return `${line}<tr>
    <td style="font-size:13px;line-height:1.5;color:${last ? C.title : C.muted};${last ? "font-weight:700;" : ""}padding:${top}px 12px 0 0;text-align:left;">${k}</td>
    <td align="right" style="font-size:13px;line-height:1.5;color:${C.title};font-weight:${last ? 800 : 600};padding:${top}px 0 0;text-align:right;white-space:nowrap;">${v}</td>
  </tr>`;
    })
    .join("")}
</table>`;
}

/** Bullets in their own cell, so wrapped lines stay under the text. */
export function emailList(items: string[]): string {
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
  ${items
    .map(
      (i) => `<tr>
    <td width="16" valign="top" style="width:16px;padding:5px 0 0;font-size:13px;line-height:1.6;color:${C.forest};">&bull;</td>
    <td style="padding:5px 0;font-size:13px;line-height:1.6;color:${C.body};text-align:left;">${i}</td>
  </tr>`,
    )
    .join("")}
</table>`;
}

/**
 * A code shown large and centred. Codes are read out digit by digit, so the
 * code is the one thing that is bigger than the heading.
 */
export function emailCode(value: string): string {
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
  <tr><td bgcolor="${C.panel}" style="background-color:${C.panel};border:1px solid ${C.border};border-radius:12px;padding:26px 20px;text-align:center;">
    <span style="font-family:${EMAIL_FONT};font-size:40px;font-weight:800;letter-spacing:10px;color:${C.forest};line-height:1;">${value}</span>
  </td></tr>
</table>`;
}

/**
 * The one call to action: lime with forest text, like the app's main button.
 * Full width, because on a phone a small button off to one side is a small
 * target. The table form is the one Outlook draws correctly.
 */
export function emailButton(href: string, label: string, marginBottom = 0): string {
  return `<table role="presentation" border="0" cellspacing="0" cellpadding="0" width="100%" style="width:100%;margin:0 0 ${marginBottom}px;">
  <tr><td align="center" bgcolor="${C.lime}" style="background-color:${C.lime};border-radius:999px;">
    <a href="${href}" style="display:block;padding:15px 24px;font-family:${EMAIL_FONT};font-size:15px;font-weight:700;color:${C.forest};text-decoration:none;text-align:center;">${label}</a>
  </td></tr>
</table>`;
}

/** Space between blocks, in pixels. */
export function emailSpace(px: number): string {
  return `<div style="height:${px}px;line-height:${px}px;font-size:0;">&nbsp;</div>`;
}

export type EmailBanner = { src: string; alt: string };

/** The pictures across the top of the card, 2:1, at twice the card width. */
export const EMAIL_BANNERS = {
  welcome: "welcome-v2.webp",
  verification: "verification-v2.webp",
  reset: "reset-password-v2.webp",
  booking: "booking-confirmed-v2.webp",
  done: "job-completed-v2.webp",
  payout: "payout-sent-v2.webp",
} as const;

export function bannerFor(site: string, name: keyof typeof EMAIL_BANNERS, alt = ""): EmailBanner {
  return { src: `${site}/media/email/${EMAIL_BANNERS[name]}`, alt };
}

/** Footer words. The policies themselves are in English for now. */
const FOOTER: Record<string, { help: string; privacy: string; terms: string; rights: string }> = {
  en: {
    help: "Help Centre",
    privacy: "Privacy Policy",
    terms: "Terms of Service",
    rights: "All rights reserved.",
  },
  si: {
    help: "උදවු මධ්‍යස්ථානය",
    privacy: "රහස්‍යතා ප්‍රතිපත්තිය",
    terms: "සේවා කොන්දේසි",
    rights: "සියලු හිමිකම් ඇවිරිණි.",
  },
  ta: {
    help: "உதவி மையம்",
    privacy: "தனியுரிமைக் கொள்கை",
    terms: "சேவை விதிமுறைகள்",
    rights: "அனைத்து உரிமைகளும் பாதுகாக்கப்பட்டவை.",
  },
};

/**
 * The page around every email: a hidden preview line, the card with an
 * optional picture, the logo and the content, then the footer with why this
 * email came, the help and policy links, and the copyright line.
 */
export function emailBase(opts: {
  site: string;
  lang?: string;
  title: string;
  preheader: string;
  content: string;
  banner?: EmailBanner;
  /** Why this email came, in small print under the card. */
  reason?: string;
}): string {
  const lang = opts.lang && FOOTER[opts.lang] ? opts.lang : "en";
  const f = FOOTER[lang];
  const year = new Date().getFullYear();
  const link = `color:${C.forest};font-weight:600;text-decoration:underline;white-space:nowrap;`;
  const banner = opts.banner
    ? `<tr><td style="padding:0;font-size:0;line-height:0;border-radius:15px 15px 0 0;">
        <img src="${opts.banner.src}" alt="${opts.banner.alt}" width="558" style="display:block;width:100%;max-width:558px;height:auto;border:0;outline:none;text-decoration:none;border-radius:15px 15px 0 0;" />
      </td></tr>`
    : "";
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${opts.title}</title>
</head>
<body bgcolor="${C.page}" style="margin:0;padding:0;background-color:${C.page};font-family:${EMAIL_FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;font-size:1px;color:${C.page};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${opts.preheader}</div>
<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="${C.page}" style="background-color:${C.page};">
  <tr><td align="center" style="padding:${GUTTER}px 16px 48px;">
    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:560px;">
      <tr><td bgcolor="${C.card}" style="background-color:${C.card};border:1px solid ${C.border};border-radius:16px;padding:0;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          ${banner}
          <tr><td align="center" style="padding:${GUTTER}px ${GUTTER}px 0;text-align:center;">
            <img src="${opts.site}/media/email/logo-email.png" alt="Sewa" width="132" height="30" style="display:block;width:132px;height:30px;border:0;margin:0 auto;" />
          </td></tr>
          <tr><td style="padding:${GUTTER + 4}px ${GUTTER}px ${GUTTER}px;font-family:${EMAIL_FONT};">
            ${opts.content}
          </td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:24px ${GUTTER}px 0;text-align:center;font-family:${EMAIL_FONT};">
        ${opts.reason ? `<p style="margin:0 0 14px;font-size:12px;line-height:1.6;color:${C.faint};">${opts.reason}</p>` : ""}
        <p style="margin:0 0 8px;font-size:12px;line-height:1.8;color:${C.faint};">
          <a href="${opts.site}/support" style="${link}">${f.help}</a>&nbsp;&nbsp;&bull;&nbsp;&nbsp;<a href="${opts.site}/privacy" style="${link}">${f.privacy}</a>&nbsp;&nbsp;&bull;&nbsp;&nbsp;<a href="${opts.site}/terms" style="${link}">${f.terms}</a>
        </p>
        <p style="margin:0;font-size:12px;line-height:1.6;color:${C.faint};">&copy; ${year} Sewa. ${f.rights}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
