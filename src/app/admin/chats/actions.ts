"use server";

import { redirect } from "next/navigation";
import { audit, isUuid, requireAdmin } from "@/lib/server/guards";

/**
 * Open a private chat in the console. The reason goes in the audit log with
 * the admin's name, and the chat stays readable to that admin for 12 hours.
 */
export async function openChat(formData: FormData) {
  const ctx = await requireAdmin("chats");
  if (!ctx) redirect("/home");
  const id = String(formData.get("conversation_id") ?? "");
  const as = String(formData.get("as") ?? "") === "seller" ? "seller" : "buyer";
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  if (!isUuid(id)) redirect("/admin/chats");
  if (reason.length < 5) {
    redirect(`/admin/chats/${id}?msg=${encodeURIComponent("Give a reason for opening this chat.")}`);
  }
  await audit(ctx.admin, ctx.adminId, "opened_chat", "conversation", id, { note: reason });
  redirect(`/admin/chats/${id}?as=${as}`);
}
