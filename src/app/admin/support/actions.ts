"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, isUuid, requireAdmin } from "@/lib/server/guards";
import { notify } from "@/lib/server/notify";

const back = (id: string, msg: string) => redirect(`/admin/support/${id}?msg=${encodeURIComponent(msg)}`);

/**
 * Answer a help chat, or leave an internal note the person never sees.
 * After an answer the chat waits for the person, or is marked solved.
 */
export async function staffReply(formData: FormData) {
  const ctx = await requireAdmin("support");
  if (!ctx) redirect("/home");
  const id = String(formData.get("ticket_id") ?? "");
  if (!isUuid(id)) redirect("/admin/support");
  const body = String(formData.get("body") ?? "").trim();
  const internal = formData.get("internal") === "on";
  const then = String(formData.get("then") ?? "waiting") === "solved" ? "solved" : "waiting";
  if (!body) back(id, "Write a message first.");
  if (body.length > 2000) back(id, "Keep the message under 2,000 characters.");

  const { data: ticket } = await ctx.admin.from("support_tickets").select("user_id, assigned_to").eq("id", id).maybeSingle();
  if (!ticket) redirect("/admin/support");
  const { error } = await ctx.admin
    .from("support_messages")
    .insert({ ticket_id: id, sender_id: ctx.adminId, from_staff: true, internal, body });
  if (error) back(id, "The message could not be saved. Try again.");

  const now = new Date().toISOString();
  const changes: Record<string, unknown> = { assigned_to: ticket.assigned_to ?? ctx.adminId };
  if (!internal) {
    changes.status = then;
    changes.last_message_at = now;
    changes.solved_at = then === "solved" ? now : null;
  }
  await ctx.admin.from("support_tickets").update(changes).eq("id", id);
  if (!internal) {
    await notify(ticket.user_id, "support_reply", { link: `/help/support/${id}` });
    if (then === "solved") await audit(ctx.admin, ctx.adminId, "support_solved", "support_ticket", id);
  }
  revalidatePath(`/admin/support/${id}`);
  back(id, internal ? "Note saved. Only staff can see it." : then === "solved" ? "Sent and marked solved." : "Sent. The chat now waits for them.");
}

/** Take the chat, move it to another line, or change its status. */
export async function updateTicket(formData: FormData) {
  const ctx = await requireAdmin("support");
  if (!ctx) redirect("/home");
  const id = String(formData.get("ticket_id") ?? "");
  if (!isUuid(id)) redirect("/admin/support");
  const what = String(formData.get("what") ?? "");
  const now = new Date().toISOString();
  let changes: Record<string, unknown> | null = null;
  let msg = "";
  if (what === "assign") {
    changes = { assigned_to: ctx.adminId };
    msg = "This chat is yours now.";
  } else if (what === "safety" || what === "money" || what === "general") {
    changes = { queue: what };
    msg = `Moved to ${what === "safety" ? "Safety" : what === "money" ? "Money" : "General"}.`;
  } else if (what === "solve") {
    changes = { status: "solved", solved_at: now };
    msg = "Marked solved.";
  } else if (what === "reopen") {
    changes = { status: "open", solved_at: null };
    msg = "Opened again.";
  }
  if (!changes) redirect(`/admin/support/${id}`);
  await ctx.admin.from("support_tickets").update(changes).eq("id", id);
  await audit(ctx.admin, ctx.adminId, `support_${what}`, "support_ticket", id);
  revalidatePath(`/admin/support/${id}`);
  back(id, msg);
}

/** An SOS alert has been dealt with: who, when and what was done. */
export async function handleSos(formData: FormData) {
  const ctx = await requireAdmin("support");
  if (!ctx) redirect("/home");
  const alertId = String(formData.get("alert_id") ?? "");
  const ticketId = String(formData.get("ticket_id") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  if (!isUuid(alertId) || !isUuid(ticketId)) redirect("/admin/support");
  if (note.length < 5) back(ticketId, "Say what was done before closing the alert.");
  await ctx.admin
    .from("sos_alerts")
    .update({ handled_at: new Date().toISOString(), handled_by: ctx.adminId, handled_note: note })
    .eq("id", alertId)
    .is("handled_at", null);
  await audit(ctx.admin, ctx.adminId, "sos_handled", "sos_alert", alertId, { note });
  revalidatePath(`/admin/support/${ticketId}`);
  back(ticketId, "Alert closed.");
}
