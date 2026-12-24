/**
 * Chat warnings: a message that asks to pay outside Sewa, shares bank
 * details or carries a link gets a short safety note under it, for both
 * people. The server sets messages.warning when the message is sent; the
 * message box uses the same check to nudge the sender while they type.
 * Nothing is blocked: the note only explains the risk.
 */
export type ChatWarning = "pay_outside" | "bank_details" | "link";

const PAY_OUTSIDE: RegExp[] = [
  // "pay me directly", "send the money by ez cash", "transfer to my account"
  /\b(?:pay|paying|payment|send(?:\s+the)?\s+money|transfer)\b[^.!?\n]{0,30}\b(?:direct(?:ly)?|outside|cash|in\s+hand|by\s+hand|ez\s?cash|frimi|genie|bank\s+transfer|my\s+account|to\s+me)\b/i,
  /\b(?:cash\s+only|pay\s+cash|pay\s+me|deposit\s+(?:it|the\s+money|to))\b/i,
  // "without Sewa", "outside the app", "off the app"
  /\b(?:without|outside|off)\s+(?:of\s+)?(?:sewa|the\s+app)\b/i,
  /\bcancel\b[^.!?\n]{0,30}\b(?:sewa|the\s+app|the\s+booking)\b[^.!?\n]{0,40}\bpay\b/i,
];

const BANK_WORDS =
  /\b(?:a\/c|acc(?:ount)?\.?\s?(?:no|number|#)|account\s+number|branch\s+code|swift|iban|boc|bank\s+of\s+ceylon|commercial\s+bank|sampath|hnb|hatton\s+national|people'?s\s+bank|nsb|seylan|ndb|dfcc|nations\s+trust|pan\s+asia|union\s+bank|amana)\b/i;

const LINK =
  /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|lk|net|org|io|me|link|ly|xyz|info|app|site|shop)(?=[/\s?#]|$)/i;

export function chatWarning(text: string): ChatWarning | null {
  if (!text) return null;
  if (PAY_OUTSIDE.some((re) => re.test(text))) return "pay_outside";
  if (BANK_WORDS.test(text) && /\d{6,}/.test(text.replace(/[\s-]/g, ""))) return "bank_details";
  if (LINK.test(text)) return "link";
  return null;
}
