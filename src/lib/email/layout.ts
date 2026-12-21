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

/**
 * The app's dark palette, for mail apps that follow the phone's dark mode and
 * read the style block (Apple Mail, iOS Mail, Outlook, Samsung Mail, Hey).
 * Gmail's apps ignore it and darken the light email on their own, so the
 * light design must also survive that: the logo has a white edge that only
 * shows on a dark card, and nothing relies on a colour Gmail might change.
 */
const D = {
  page: "#121511",
  card: "#1e211d",
  panel: "#2a2c29",
  border: "#2e312e",
  title: "#f3f5f1",
  body: "#dfe3dc",
  muted: "#cacfc7",
  faint: "#b4b9b0",
};

/** The title face, as in the app. Apple Mail and iOS Mail load it; others fall back. */
const TITLE_FONT = `'Bricolage Grotesque',${"'Inter','Noto Sans Sinhala','Noto Sans Tamil',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"}`;

/**
 * Class names carry the dark colours, since inline styles cannot hold a media
 * query. [data-ogsc] and [data-ogsb] are what Outlook.com and the Outlook apps
 * put on text and backgrounds when they darken an email.
 */
const DARK_RULES = `
.em-page{background-color:${D.page}!important}
.em-card{background-color:${D.card}!important;border-color:${D.border}!important}
.em-panel{background-color:${D.panel}!important;border-color:${D.border}!important}
.em-line{border-color:${D.border}!important}
.em-title{color:${D.title}!important}
.em-body{color:${D.body}!important}
.em-muted{color:${D.muted}!important}
.em-faint{color:${D.faint}!important}
.em-link,.em-accent{color:${C.lime}!important}
.em-btn{background-color:${C.lime}!important}
.em-btn-a{color:${C.forest}!important}
.em-logo-light{display:none!important;max-height:0!important;overflow:hidden!important}
.em-logo-dark{display:block!important;max-height:none!important;overflow:visible!important}`;

function darkStyles(): string {
  const outlook = (sel: "[data-ogsc]" | "[data-ogsb]") =>
    DARK_RULES.trim()
      .split("\n")
      .filter((r) => (sel === "[data-ogsb]" ? /background|border/.test(r) : !/background/.test(r)))
      .map((r) => `${sel} ${r}`)
      .join("\n");
  return `<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
.em-logo-dark{display:none;max-height:0;overflow:hidden}
@media (prefers-color-scheme: dark){${DARK_RULES}
}
${outlook("[data-ogsc]")}
${outlook("[data-ogsb]")}
</style>`;
}

export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** "Hello Nimal," above the heading. */
export function emailHello(text: string): string {
  return `<p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:${C.muted};text-align:left;" class="em-muted">${text}</p>`;
}

/** The heading. One per email. */
export function emailTitle(text: string): string {
  return `<h1 class="em-title" style="margin:0 0 10px;font-family:${TITLE_FONT};font-size:23px;line-height:1.25;font-weight:600;letter-spacing:-0.3px;color:${C.title};text-align:left;">${text}</h1>`;
}

/** The sentence under the heading. */
export function emailLead(text: string, marginBottom = 24): string {
  return `<p class="em-body" style="margin:0 0 ${marginBottom}px;font-size:15px;line-height:1.65;color:${C.body};text-align:left;">${text}</p>`;
}

/** An ordinary paragraph. */
export function emailBody(text: string, marginBottom = 24): string {
  return `<p class="em-body" style="margin:0 0 ${marginBottom}px;font-size:14px;line-height:1.7;color:${C.body};text-align:left;">${text}</p>`;
}

/** Small print under the button. */
export function emailNote(text: string, marginBottom = 0): string {
  return `<p class="em-faint" style="margin:0 0 ${marginBottom}px;font-size:12px;line-height:1.7;color:${C.faint};text-align:left;">${text}</p>`;
}

/** Small uppercase label above a panel. */
export function emailLabel(text: string): string {
  return `<p class="em-muted" style="margin:0 0 12px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${C.muted};text-align:left;">${text}</p>`;
}

/** The one surface used for grouped information. */
export function emailPanel(inner: string, marginBottom = 24): string {
  return `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0 0 ${marginBottom}px;">
  <tr><td class="em-panel" bgcolor="${C.panel}" style="background-color:${C.panel};border:1px solid ${C.border};border-radius:12px;padding:20px;text-align:left;">${inner}</td></tr>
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
        ? `<tr><td class="em-line" colspan="2" style="padding:12px 0 0;border-bottom:1px solid ${C.border};font-size:0;line-height:0;">&nbsp;</td></tr>`
        : "";
      return `${line}<tr>
    <td class="${last ? "em-title" : "em-muted"}" style="font-size:13px;line-height:1.5;color:${last ? C.title : C.muted};${last ? "font-weight:700;" : ""}padding:${top}px 12px 0 0;text-align:left;">${k}</td>
    <td class="em-title" align="right" style="font-size:13px;line-height:1.5;color:${C.title};font-weight:${last ? 800 : 600};padding:${top}px 0 0;text-align:right;white-space:nowrap;">${v}</td>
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
    <td class="em-accent" width="16" valign="top" style="width:16px;padding:5px 0 0;font-size:13px;line-height:1.6;color:${C.forest};">&bull;</td>
    <td class="em-body" style="padding:5px 0;font-size:13px;line-height:1.6;color:${C.body};text-align:left;">${i}</td>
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
  <tr><td class="em-panel" bgcolor="${C.panel}" style="background-color:${C.panel};border:1px solid ${C.border};border-radius:12px;padding:24px 12px;text-align:center;">
    <span class="em-accent" style="font-family:${EMAIL_FONT};font-size:36px;font-weight:800;letter-spacing:6px;color:${C.forest};line-height:1;">${value}</span>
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
  <tr><td class="em-btn" align="center" bgcolor="${C.lime}" style="background-color:${C.lime};border-radius:999px;">
    <a class="em-btn-a" href="${href}" style="display:block;padding:15px 24px;font-family:${EMAIL_FONT};font-size:15px;font-weight:700;color:${C.forest};text-decoration:none;text-align:center;">${label}</a>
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
  task: "task-offer.webp",
  taskWon: "task-won.webp",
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
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${opts.title}</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600&amp;display=swap" rel="stylesheet">
${darkStyles()}
</head>
<body class="em-page" bgcolor="${C.page}" style="margin:0;padding:0;background-color:${C.page};font-family:${EMAIL_FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;font-size:1px;color:${C.page};line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${opts.preheader}</div>
<table class="em-page" role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" bgcolor="${C.page}" style="background-color:${C.page};">
  <tr><td align="center" style="padding:${GUTTER}px 16px 48px;">
    <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:560px;">
      <tr><td class="em-card" bgcolor="${C.card}" style="background-color:${C.card};border:1px solid ${C.border};border-radius:16px;padding:0;">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
          ${banner}
          <tr><td align="center" style="padding:${GUTTER}px ${GUTTER}px 0;text-align:center;">
            <img class="em-logo-light" src="${opts.site}/media/email/logo-email-v2.png" alt="Sewa" width="132" height="34" style="display:block;width:132px;height:34px;border:0;margin:0 auto;" />
            <!--[if !mso]><!--><div class="em-logo-dark" style="display:none;max-height:0;overflow:hidden;mso-hide:all;"><img src="${opts.site}/media/email/logo-email-dark.png" alt="Sewa" width="132" height="34" style="display:block;width:132px;height:34px;border:0;margin:0 auto;" /></div><!--<![endif]-->
          </td></tr>
          <tr><td style="padding:${GUTTER + 4}px ${GUTTER}px ${GUTTER}px;font-family:${EMAIL_FONT};">
            ${opts.content}
          </td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:24px ${GUTTER}px 0;text-align:center;font-family:${EMAIL_FONT};">
        ${opts.reason ? `<p class="em-faint" style="margin:0 0 14px;font-size:12px;line-height:1.6;color:${C.faint};">${opts.reason}</p>` : ""}
        <p class="em-faint" style="margin:0 0 8px;font-size:12px;line-height:1.8;color:${C.faint};">
          <a class="em-link" href="${opts.site}/support" style="${link}">${f.help}</a>&nbsp;&nbsp;&bull;&nbsp; <a class="em-link" href="${opts.site}/privacy" style="${link}">${f.privacy}</a>&nbsp;&nbsp;&bull;&nbsp; <a class="em-link" href="${opts.site}/terms" style="${link}">${f.terms}</a>
        </p>
        <p class="em-faint" style="margin:0;font-size:12px;line-height:1.6;color:${C.faint};">&copy; ${year} Sewa. ${f.rights}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
