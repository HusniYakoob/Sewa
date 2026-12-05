/**
 * Keep deals on Sewa until a booking is paid: before that, phone numbers,
 * email addresses and chat-app links in messages are hidden. This protects
 * buyers (payment held until the job is done) and Sewa's fee. Once the pair
 * has a paid booking, messages pass through unchanged.
 */
const HIDDEN = "[hidden until a booking is paid]";

const PATTERNS: RegExp[] = [
  // Email addresses.
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  // Links to chat apps and phone links.
  /\b(?:wa\.me|whatsapp\.com|viber\.com|t\.me|telegram\.me|imo\.im)\/\S*/gi,
  /\btel:\S+/gi,
  // Phone numbers: 9 or more digits, allowing spaces, dots, dashes and brackets.
  /(?:\+?\d[\s().-]*){9,}/g,
];

export function maskContactDetails(text: string): string {
  let out = text;
  for (const re of PATTERNS) out = out.replace(re, HIDDEN);
  return out;
}
