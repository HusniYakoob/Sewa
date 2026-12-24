/** Words for report kinds in the console. Chat reports keep their reason in subject. */
export const REPORT_KIND: Record<string, string> = {
  payment: "Payment",
  quality: "Job quality",
  safety: "Safety",
  no_show: "No show",
  other: "Something else",
  chat_message: "Chat message",
};

export const CHAT_REASON: Record<string, string> = {
  pay_outside: "Asked to pay outside Sewa",
  scam: "Scam or suspicious link",
  rude: "Rude or abusive",
  threat: "Threat or safety worry",
  other: "Something else",
};

export function reportTitle(r: { category: string; subject: string }): string {
  return r.category === "chat_message" ? (CHAT_REASON[r.subject] ?? r.subject) : r.subject;
}
