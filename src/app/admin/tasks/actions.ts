"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";
import { notify } from "@/lib/server/notify";
import { TASK_NEAR_KM, TASK_OPEN_DAYS, kmBetween } from "@/lib/tasks";

/**
 * Console: tasks. Every task waits here before providers can see it. The
 * console can approve it, send it back, close or remove it, and remove an
 * offer or hide a question on it.
 */

type Ctx = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;
type Task = {
  id: string;
  buyer_id: string;
  category_id: string;
  title: string;
  status: string;
  area_name: string;
  lat: number | null;
  lng: number | null;
  when_type: string;
  when_date: string | null;
};

/** How many providers are told about one new task, at most. */
const MATCH_LIMIT = 30;

async function ctxOrBack(): Promise<Ctx> {
  const ctx = await requireAdmin("tasks");
  if (!ctx) redirect("/home");
  return ctx;
}

function str(formData: FormData, key: string, max = 500): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function back(path: string, msg?: string): never {
  redirect(msg ? `${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}` : path);
}

const RETURN = /^\/admin\/tasks(\/[0-9a-f-]{36})?(\?[A-Za-z0-9_=&%+.-]*)?$/;

function backTo(formData: FormData): string {
  const r = str(formData, "return_to", 300).replace(/[?&]msg=[^&]*/g, "");
  return RETURN.test(r) ? r : "/admin/tasks";
}

async function loadTask(ctx: Ctx, id: string): Promise<Task | null> {
  const { data } = await ctx.admin
    .from("tasks")
    .select("id, buyer_id, category_id, title, status, area_name, lat, lng, when_type, when_date")
    .eq("id", id)
    .maybeSingle();
  return data as Task | null;
}

function refresh(id: string) {
  revalidatePath("/admin/tasks");
  revalidatePath(`/admin/tasks/${id}`);
  revalidatePath("/tasks");
  revalidatePath("/tasks/near");
  revalidatePath(`/tasks/${id}`);
}

/** Close every live offer on a task and tell each provider. */
async function closeOffers(ctx: Ctx, task: Task, kind: "task_closed" | "task_offer_removed", reason?: string) {
  const { data } = await ctx.admin
    .from("task_offers")
    .update(kind === "task_offer_removed" ? { status: "removed", removed_reason: reason ?? null } : { status: "declined" })
    .eq("task_id", task.id)
    .eq("status", "active")
    .select("seller:seller_profiles(user_id)");
  for (const o of (data ?? []) as unknown as { seller: { user_id: string } | null }[]) {
    await notify(o.seller?.user_id, kind, { data: { task: task.title, reason: reason ?? "" }, link: "/tasks/near" });
  }
}

/**
 * Tell verified providers with a live ad in the task's category, near the
 * task, that it is open. At most MATCH_LIMIT, nearest first.
 */
async function tellProviders(ctx: Ctx, task: Task) {
  const { data } = await ctx.admin
    .from("services")
    .select("lat, lng, seller:seller_profiles!inner(id, user_id, nic_verified, suspended)")
    .eq("category_id", task.category_id)
    .eq("status", "active")
    .is("deleted_at", null)
    .limit(500);
  const best = new Map<string, number>();
  for (const ad of (data ?? []) as unknown as {
    lat: number | null;
    lng: number | null;
    seller: { user_id: string; nic_verified: boolean; suspended: boolean } | null;
  }[]) {
    const s = ad.seller;
    if (!s || !s.nic_verified || s.suspended || s.user_id === task.buyer_id) continue;
    const km =
      task.lat != null && task.lng != null && ad.lat != null && ad.lng != null
        ? kmBetween({ lat: ad.lat, lng: ad.lng }, { lat: task.lat, lng: task.lng })
        : TASK_NEAR_KM;
    if (km > TASK_NEAR_KM) continue;
    best.set(s.user_id, Math.min(best.get(s.user_id) ?? Infinity, km));
  }
  const users = [...best.entries()].sort((a, b) => a[1] - b[1]).slice(0, MATCH_LIMIT);
  for (const [userId] of users) {
    await notify(userId, "task_match", { data: { task: task.title, area: task.area_name }, link: `/tasks/${task.id}` });
  }
  return users.length;
}

/**
 * Approve a task: it opens for offers for 3 days, or until the end of the
 * day the buyer needs it by, whichever comes first.
 */
export async function approveTask(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  if (!isUuid(id)) back(path);
  const task = await loadTask(ctx, id);
  if (!task) back(path, "This task is no longer there.");
  if (task.status !== "review" && task.status !== "changes") back(path, "This task is not waiting for review.");

  const now = Date.now();
  let ends = now + TASK_OPEN_DAYS * 86400_000;
  if (task.when_type !== "flexible" && task.when_date) {
    const dayEnd = new Date(`${task.when_date}T20:00:00+05:30`).getTime();
    if (dayEnd <= now + 2 * 3600_000) back(path, "The date on this task has passed. Send it back so the buyer can change it.");
    ends = Math.min(ends, dayEnd);
  }
  const at = new Date(now).toISOString();
  const { error } = await ctx.admin
    .from("tasks")
    .update({
      status: "open",
      opened_at: at,
      expires_at: new Date(ends).toISOString(),
      reviewed_at: at,
      reviewed_by: ctx.adminId,
      review_note: null,
    })
    .eq("id", id)
    .in("status", ["review", "changes"]);
  if (error) back(path, "The task could not be approved. Please try again.");
  await notify(task.buyer_id, "task_approved", { data: { task: task.title }, link: `/tasks/${id}` });
  const told = await tellProviders(ctx, task);
  await audit(ctx.admin, ctx.adminId, "approved_task", "task", id, { note: `Providers told: ${told}` });
  refresh(id);
  back(path, told ? `Approved. ${told === 1 ? "1 provider nearby was" : `${told} providers nearby were`} told.` : "Approved. No providers nearby were found to tell yet.");
}

/** Send a task back to the buyer with what to change. */
export async function sendTaskBack(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(id)) back(path);
  if (reason.length < 5) back(path, "Write what the buyer should change.");
  const task = await loadTask(ctx, id);
  if (!task) back(path, "This task is no longer there.");
  if (task.status !== "review") back(path, "Only a task waiting for review can be sent back.");
  const { error } = await ctx.admin
    .from("tasks")
    .update({ status: "changes", review_note: reason, reviewed_at: new Date().toISOString(), reviewed_by: ctx.adminId })
    .eq("id", id)
    .eq("status", "review");
  if (error) back(path, "The task could not be sent back. Please try again.");
  await notify(task.buyer_id, "task_changes", { data: { task: task.title, reason }, link: `/tasks/${id}/edit` });
  await audit(ctx.admin, ctx.adminId, "sent_task_back", "task", id, { note: reason });
  refresh(id);
  back(path, "Sent back. The buyer has been told what to change.");
}

/** Close an open task for the buyer. Live offers are closed and their providers told. */
export async function closeTaskByConsole(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(id)) back(path);
  if (reason.length < 5) back(path, "Write why the task is closed.");
  const task = await loadTask(ctx, id);
  if (!task) back(path, "This task is no longer there.");
  if (!["review", "changes", "open"].includes(task.status)) back(path, "This task is already closed.");
  const { error } = await ctx.admin
    .from("tasks")
    .update({ status: "closed", closed_at: new Date().toISOString(), review_note: reason })
    .eq("id", id)
    .in("status", ["review", "changes", "open"]);
  if (error) back(path, "The task could not be closed. Please try again.");
  await closeOffers(ctx, task, "task_closed");
  await audit(ctx.admin, ctx.adminId, "closed_task", "task", id, { note: reason });
  refresh(id);
  back(path, "Closed. Providers who offered have been told.");
}

/** Remove a task that breaks the rules. Typed confirmation (REMOVE). */
export async function removeTask(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const id = str(formData, "id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(id)) back(path);
  if (str(formData, "confirm", 20) !== "REMOVE") back(path, "Type REMOVE to confirm.");
  if (reason.length < 5) back(path, "Write why the task is removed.");
  const task = await loadTask(ctx, id);
  if (!task) back(path, "This task is no longer there.");
  if (task.status === "removed") back(path, "This task is already removed.");
  if (task.status === "assigned") back(path, "This task is booked. Manage the booking instead.");
  const { error } = await ctx.admin
    .from("tasks")
    .update({ status: "removed", closed_at: new Date().toISOString(), review_note: reason, reviewed_by: ctx.adminId, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .neq("status", "assigned");
  if (error) back(path, "The task could not be removed. Please try again.");
  await closeOffers(ctx, task, "task_closed");
  await notify(task.buyer_id, "task_removed", { data: { task: task.title, reason }, link: `/tasks/${id}` });
  await audit(ctx.admin, ctx.adminId, "removed_task", "task", id, { note: reason, changes: { status: { from: task.status, to: "removed" } } });
  refresh(id);
  back(path, "Removed. The buyer has been told why.");
}

/** Remove one offer from a task (for example one that asks to pay outside Sewa). */
export async function removeOffer(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const offerId = str(formData, "offer_id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(offerId)) back(path);
  if (reason.length < 5) back(path, "Write why the offer is removed.");
  const { data } = await ctx.admin
    .from("task_offers")
    .update({ status: "removed", removed_reason: reason })
    .eq("id", offerId)
    .eq("status", "active")
    .select("task_id, seller:seller_profiles(user_id), task:tasks!task_offers_task_id_fkey(title)");
  const row = (data ?? [])[0] as unknown as { task_id: string; seller: { user_id: string } | null; task: { title: string } | null } | undefined;
  if (!row) back(path, "This offer is no longer active.");
  await notify(row.seller?.user_id, "task_offer_removed", { data: { task: row.task?.title ?? "", reason }, link: `/tasks/${row.task_id}` });
  await audit(ctx.admin, ctx.adminId, "removed_offer", "task", row.task_id, { note: reason, changes: { offer: { to: offerId } } });
  refresh(row.task_id);
  back(path, "Offer removed. The provider has been told why.");
}

/** Hide a question (and its answer) from a task. */
export async function hideQuestion(formData: FormData) {
  const ctx = await ctxOrBack();
  const path = backTo(formData);
  const questionId = str(formData, "question_id", 40);
  const reason = str(formData, "reason", 500);
  if (!isUuid(questionId)) back(path);
  if (reason.length < 5) back(path, "Write why the question is hidden.");
  const { data } = await ctx.admin
    .from("task_questions")
    .update({ hidden_at: new Date().toISOString(), hidden_by: ctx.adminId })
    .eq("id", questionId)
    .is("hidden_at", null)
    .select("task_id");
  const row = (data ?? [])[0] as { task_id: string } | undefined;
  if (!row) back(path, "This question is already hidden.");
  await audit(ctx.admin, ctx.adminId, "hid_question", "task", row.task_id, { note: reason });
  refresh(row.task_id);
  back(path, "Question hidden.");
}
