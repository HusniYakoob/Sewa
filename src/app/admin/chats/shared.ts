import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** How long one opening, with its reason, lets an admin read a chat. */
export const CHAT_ACCESS_HOURS = 12;

/** True when this admin opened this chat, with a reason, in the last few hours. */
export async function chatOpenedRecently(admin: AdminClient, adminId: string, conversationId: string): Promise<boolean> {
  const since = new Date(Date.now() - CHAT_ACCESS_HOURS * 3600_000).toISOString();
  const { data } = await admin
    .from("audit_logs")
    .select("id")
    .eq("admin_id", adminId)
    .eq("action", "opened_chat")
    .eq("entity_id", conversationId)
    .gte("created_at", since)
    .limit(1);
  return Boolean(data?.length);
}

export const REPORT_REASON: Record<string, string> = {
  pay_outside: "Asked to pay outside Sewa",
  scam: "Scam or suspicious link",
  rude: "Rude or abusive",
  threat: "Threat or safety worry",
  other: "Something else",
};

export const WARNING_LABEL: Record<string, string> = {
  pay_outside: "Payment outside Sewa",
  bank_details: "Bank details",
  link: "Link",
};
