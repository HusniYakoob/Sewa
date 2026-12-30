"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";
import { sendSoon } from "@/lib/server/notify";

const PAGE = "/admin/privacy";

function back(msg: string): never {
  redirect(`${PAGE}?msg=${encodeURIComponent(msg)}`);
}

function str(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

/** A date and time typed in the console (Colombo time), or null. */
function when(formData: FormData, key: string): string | null {
  const v = str(formData, key, 20);
  if (!v) return null;
  const d = new Date(`${v}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Answer a privacy request: done, or not possible with the reason. */
export async function answerPrivacyRequest(formData: FormData) {
  const ctx = await requireAdmin("privacy");
  if (!ctx) redirect("/home");
  const id = str(formData, "id", 40);
  const status = str(formData, "status", 10);
  const reply = str(formData, "reply", 2000);
  if (!isUuid(id) || !["done", "refused"].includes(status)) back("Choose Done or Not Possible.");
  if (reply.length < 5) back("Write the answer the person will read.");
  const { data, error } = await ctx.admin.rpc("answer_privacy_request", {
    p_id: id,
    p_status: status,
    p_reply: reply,
    p_admin: ctx.adminId,
  });
  const res = (data ?? {}) as { ok?: boolean; error?: string };
  if (error || res.error) back(res.error === "already_answered" ? "This request was already answered." : "The answer could not be saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, "answered_privacy_request", "privacy_request", id, { note: `${status}: ${reply.slice(0, 200)}` });
  sendSoon();
  revalidatePath(PAGE);
  back("Answered. The person has been told.");
}

/** Log a possible breach as soon as it is found. */
export async function logIncident(formData: FormData) {
  const ctx = await requireAdmin("privacy");
  if (!ctx) redirect("/home");
  const title = str(formData, "title", 140);
  const what = str(formData, "what", 4000);
  const kinds = str(formData, "kinds", 500);
  const found = when(formData, "found_at");
  const peopleRaw = str(formData, "people", 9);
  const people = peopleRaw ? Number(peopleRaw) : null;
  if (title.length < 3 || what.length < 5) back("Give the incident a title and say what happened.");
  if (!found) back("Say when it was found.");
  if (people !== null && (!Number.isInteger(people) || people < 0)) back("People affected must be a whole number.");
  const { data, error } = await ctx.admin
    .from("data_incidents")
    .insert({ title, what_happened: what, data_kinds: kinds || null, people_affected: people, found_at: found, created_by: ctx.adminId })
    .select("id")
    .single();
  if (error || !data) back("The incident could not be logged. Please try again.");
  await audit(ctx.admin, ctx.adminId, "logged_incident", "data_incident", (data as { id: string }).id, { note: title });
  revalidatePath(PAGE);
  back("Incident logged. Follow the breach plan below.");
}

/** Record the decision and who was told, or close the incident. */
export async function updateIncident(formData: FormData) {
  const ctx = await requireAdmin("privacy");
  if (!ctx) redirect("/home");
  const id = str(formData, "id", 40);
  if (!isUuid(id)) back("Incident not found.");
  const serious = str(formData, "serious", 5);
  const close = formData.get("close") === "1";
  const notes = str(formData, "notes", 4000);
  const changes: Record<string, unknown> = {
    serious: serious === "yes" ? true : serious === "no" ? false : null,
    authority_told_at: when(formData, "authority_told_at"),
    people_told_at: when(formData, "people_told_at"),
    notes: notes || null,
  };
  if (serious === "yes" || serious === "no") changes.decided_by = ctx.adminId;
  if (close) {
    changes.status = "closed";
    changes.closed_at = new Date().toISOString();
  }
  const { error } = await ctx.admin.from("data_incidents").update(changes).eq("id", id).eq("status", "open");
  if (error) back("The incident could not be saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, close ? "closed_incident" : "updated_incident", "data_incident", id, { changes });
  revalidatePath(PAGE);
  back(close ? "Incident closed." : "Incident saved.");
}
