"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanImage } from "@/lib/server/images";
import { allow, tooMany } from "@/lib/server/rate-limit";
import { blockedBy, maintenanceMessage } from "@/lib/server/settings";
import { textProblem } from "@/lib/server/content-check";
import { notify } from "@/lib/server/notify";
import { isUuid } from "@/lib/server/guards";
import { getPlace } from "@/lib/places";
import { computeFees } from "@/lib/pricing";
import { timeProblemText, type TimeProblem } from "@/lib/service-hours";
import { getDictionary } from "@/i18n/server";
import {
  MAX_TASK_PHOTOS,
  OFFER_MIN_LEAD_HOURS,
  TASK_MAX_DAYS,
  offerTotal,
  taskPhotoUrl,
} from "@/lib/tasks";

/**
 * Post a Task. Every write goes through the server with the service role,
 * after the checks here; the database keeps the same limits (0029) whatever
 * happens. New and edited tasks wait for the console before they are public.
 */

export interface TaskFormState {
  error?: string;
  ok?: boolean;
  /** An offer that was changed rather than sent new. */
  updated?: boolean;
}

type Admin = ReturnType<typeof createAdminClient>;

const str = (fd: FormData, key: string, max = 2000) => String(fd.get(key) ?? "").trim().slice(0, max);

async function me() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** The signed-in person's seller profile, with their plan's daily offer limit. */
async function mySeller(admin: Admin, userId: string) {
  const { data } = await admin
    .from("seller_profiles")
    .select("id, user_id, nic_verified, suspended, commission_rate, profile_public, plan:plans(task_offers_per_day)")
    .eq("user_id", userId)
    .maybeSingle();
  return data as unknown as {
    id: string;
    user_id: string;
    nic_verified: boolean;
    suspended: boolean;
    commission_rate: number;
    profile_public: boolean;
    plan: { task_offers_per_day: number } | null;
  } | null;
}

type TaskRow = {
  id: string;
  buyer_id: string;
  category_id: string;
  title: string;
  status: string;
  area_name: string;
  expires_at: string | null;
};

async function loadTask(admin: Admin, id: string): Promise<TaskRow | null> {
  if (!isUuid(id)) return null;
  const { data } = await admin
    .from("tasks")
    .select("id, buyer_id, category_id, title, status, area_name, expires_at")
    .eq("id", id)
    .maybeSingle();
  return data as TaskRow | null;
}

function refresh(taskId?: string) {
  revalidatePath("/tasks");
  revalidatePath("/tasks/near");
  revalidatePath("/admin/tasks");
  if (taskId) {
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath(`/admin/tasks/${taskId}`);
  }
}

function todayInColombo(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Buyer: post, edit, close
// ---------------------------------------------------------------------------

/** Post a new task, or save changes to one waiting for review. Either way it waits for the console. */
export async function saveTask(_prev: TaskFormState, fd: FormData): Promise<TaskFormState> {
  const t = await getDictionary();
  const w = t.tasks;
  const paused = await maintenanceMessage();
  if (paused) return { error: paused };
  const user = await me();
  if (!user) return { error: t.common.signedOut };

  const taskId = str(fd, "task_id", 40);
  const categoryId = str(fd, "category_id", 40);
  const subcategoryId = str(fd, "subcategory_id", 40);
  const title = str(fd, "title", 200).replace(/\s+/g, " ");
  const details = str(fd, "details", 2500);
  const placeId = str(fd, "place_id", 80);
  const whenType = str(fd, "when_type", 10);
  const whenDate = str(fd, "when_date", 10);
  const timeOfDay = str(fd, "time_of_day", 10);
  const budgetRaw = str(fd, "budget", 20).replace(/[,\s]/g, "");
  const budgetUnit = str(fd, "budget_unit", 5) === "hour" ? "hour" : "job";

  if (!isUuid(categoryId)) return { error: w.errCategory };
  if (title.length < 3 || title.length > 120) return { error: w.errTitle };
  if (details.length < 10 || details.length > 2000) return { error: w.errDetails };
  if (!["on", "before", "flexible"].includes(whenType)) return { error: w.errDate };
  if (whenType !== "flexible") {
    const max = new Date(Date.now() + TASK_MAX_DAYS * 86400_000).toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(whenDate) || whenDate < todayInColombo() || whenDate > max) {
      return { error: w.errDate };
    }
  }
  let budget: number | null = null;
  if (budgetRaw) {
    budget = Number(budgetRaw);
    if (!Number.isFinite(budget) || budget < 100 || budget > 10_000_000) return { error: w.errBudget };
    budget = Math.round(budget);
  }
  const place = await getPlace(placeId);
  if (!place) return { error: w.errArea };
  const problem = await textProblem([title, details], { contacts: true });
  if (problem) return { error: problem };

  const admin = createAdminClient();
  const { data: cat } = await admin.from("categories").select("id").eq("id", categoryId).eq("is_active", true).maybeSingle();
  if (!cat) return { error: w.errCategory };
  // A job type is optional and must belong to the chosen category.
  let subcategory: string | null = null;
  if (subcategoryId) {
    if (!isUuid(subcategoryId)) return { error: w.errCategory };
    const { data: sub } = await admin
      .from("subcategories")
      .select("id")
      .eq("id", subcategoryId)
      .eq("category_id", categoryId)
      .eq("is_active", true)
      .maybeSingle();
    if (!sub) return { error: w.errCategory };
    subcategory = subcategoryId;
  }
  // Photos sent with a new task (up to the limit; each one cleaned on the server).
  const files = taskId ? [] : fd.getAll("photo").filter((f): f is File => f instanceof File && f.size > 0).slice(0, MAX_TASK_PHOTOS);
  const images: Buffer[] = [];
  for (const file of files) {
    const img = await cleanImage(file, 1600);
    if (!img.ok) return { error: img.error };
    images.push(img.data);
  }

  const fields = {
    category_id: categoryId,
    subcategory_id: subcategory,
    title,
    details,
    place_id: place.id,
    area_name: place.name,
    district: place.district,
    lat: place.lat,
    lng: place.lng,
    when_type: whenType,
    when_date: whenType === "flexible" ? null : whenDate,
    time_of_day: ["morning", "afternoon", "evening"].includes(timeOfDay) ? timeOfDay : "any",
    budget,
    budget_unit: budgetUnit,
    status: "review",
    submitted_at: new Date().toISOString(),
  };

  if (taskId) {
    const task = await loadTask(admin, taskId);
    if (!task || task.buyer_id !== user.id) return { error: w.errNotFound };
    if (task.status !== "review" && task.status !== "changes") return { error: w.errNotEditable };
    const { error } = await admin.from("tasks").update(fields).eq("id", task.id).in("status", ["review", "changes"]);
    if (error) return { error: error.code === "P0004" ? w.errLimit : w.errSave };
    refresh(task.id);
    redirect(`/tasks/${task.id}?done=saved`);
  }

  if (!(await allow(`task-post:${user.id}`, 10, 86400))) return { error: await tooMany() };
  const { data: row, error } = await admin
    .from("tasks")
    .insert({ ...fields, buyer_id: user.id })
    .select("id")
    .single();
  if (error || !row) return { error: error?.code === "P0004" ? w.errLimit : w.errSave };
  const newId = (row as { id: string }).id;
  let order = 0;
  let missed = 0;
  for (const data of images) {
    const path = `tasks/${newId}/${crypto.randomUUID()}.jpg`;
    const { error: upErr } = await admin.storage
      .from("task-photos")
      .upload(path, data, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (upErr) {
      console.error("task photo upload failed", upErr.message);
      missed += 1;
      continue;
    }
    order += 1;
    const { error: photoErr } = await admin.from("task_photos").insert({ task_id: newId, path, sort_order: order });
    if (photoErr) {
      console.error("task photo row failed", photoErr.message);
      missed += 1;
      await admin.storage.from("task-photos").remove([path]);
    }
  }
  refresh();
  redirect(`/tasks/${newId}?done=posted${missed ? "&photos=missed" : ""}`);
}

/** Close a task: no more offers. Offers still waiting are closed and their providers told. */
export async function closeTask(taskId: string): Promise<TaskFormState> {
  const t = await getDictionary();
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  const admin = createAdminClient();
  const task = await loadTask(admin, taskId);
  if (!task || task.buyer_id !== user.id) return { error: t.tasks.errNotFound };
  if (!["review", "changes", "open"].includes(task.status)) return { ok: true };
  const { error } = await admin
    .from("tasks")
    .update({ status: "closed", closed_at: new Date().toISOString() })
    .eq("id", task.id)
    .in("status", ["review", "changes", "open"]);
  if (error) return { error: t.tasks.errSave };
  const { data: offers } = await admin
    .from("task_offers")
    .update({ status: "declined" })
    .eq("task_id", task.id)
    .eq("status", "active")
    .select("seller:seller_profiles(user_id)");
  for (const o of (offers ?? []) as unknown as { seller: { user_id: string } | null }[]) {
    await notify(o.seller?.user_id, "task_closed", { data: { task: task.title }, link: "/tasks/near" });
  }
  refresh(task.id);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Photos (only while the task waits for review, so they are checked too)
// ---------------------------------------------------------------------------

export interface TaskPhotoState {
  error?: string;
  photo?: { id: string; url: string };
}

export async function addTaskPhoto(fd: FormData): Promise<TaskPhotoState> {
  const t = await getDictionary();
  const w = t.tasks;
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  if (!(await allow(`task-photo:${user.id}`, 40, 3600))) return { error: await tooMany() };
  const admin = createAdminClient();
  const task = await loadTask(admin, str(fd, "task_id", 40));
  if (!task || task.buyer_id !== user.id) return { error: w.errNotFound };
  if (task.status !== "review" && task.status !== "changes") return { error: w.errNotEditable };
  const { count } = await admin.from("task_photos").select("id", { count: "exact", head: true }).eq("task_id", task.id);
  if ((count ?? 0) >= MAX_TASK_PHOTOS) return { error: w.errSave };

  const img = await cleanImage(fd.get("file"), 1600);
  if (!img.ok) return { error: img.error };
  const path = `tasks/${task.id}/${crypto.randomUUID()}.jpg`;
  const { error: upErr } = await admin.storage
    .from("task-photos")
    .upload(path, img.data, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (upErr) return { error: w.errSave };
  const { data: row, error } = await admin
    .from("task_photos")
    .insert({ task_id: task.id, path, sort_order: (count ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !row) {
    await admin.storage.from("task-photos").remove([path]);
    return { error: w.errSave };
  }
  // A changed photo is checked again, like changed words.
  if (task.status === "changes") await admin.from("tasks").update({ status: "review" }).eq("id", task.id);
  refresh(task.id);
  return { photo: { id: (row as { id: string }).id, url: taskPhotoUrl(path) } };
}

export async function removeTaskPhoto(photoId: string): Promise<TaskPhotoState> {
  const t = await getDictionary();
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  if (!isUuid(photoId)) return { error: t.tasks.errSave };
  const admin = createAdminClient();
  const { data } = await admin
    .from("task_photos")
    .select("id, path, task:tasks(id, buyer_id, status)")
    .eq("id", photoId)
    .maybeSingle();
  const photo = data as unknown as { id: string; path: string; task: { id: string; buyer_id: string; status: string } | null } | null;
  if (!photo || photo.task?.buyer_id !== user.id) return { error: t.tasks.errNotFound };
  if (!["review", "changes"].includes(photo.task.status)) return { error: t.tasks.errNotEditable };
  await admin.storage.from("task-photos").remove([photo.path]);
  await admin.from("task_photos").delete().eq("id", photo.id);
  refresh(photo.task.id);
  return {};
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

/** A provider asks a public question on an open task. */
export async function askQuestion(_prev: TaskFormState, fd: FormData): Promise<TaskFormState> {
  const t = await getDictionary();
  const w = t.tasks;
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  const question = str(fd, "question", 600).replace(/\s+/g, " ");
  if (question.length < 2 || question.length > 500) return { error: w.errQuestion };
  const admin = createAdminClient();
  const task = await loadTask(admin, str(fd, "task_id", 40));
  if (!task) return { error: w.errNotFound };
  if (task.status !== "open") return { error: w.errClosed };
  const seller = await mySeller(admin, user.id);
  if (!seller || !seller.nic_verified || seller.suspended) return { error: w.errNic };
  if (seller.profile_public === false) return { error: w.errPrivate };
  if (task.buyer_id === user.id) return { error: w.errOwn };
  if (!(await allow(`task-question:${user.id}`, 20, 3600))) return { error: await tooMany() };
  const problem = await textProblem([question], { contacts: true });
  if (problem) return { error: problem };
  const { error } = await admin.from("task_questions").insert({ task_id: task.id, seller_id: seller.id, question });
  if (error) return { error: w.errSave };
  await notify(task.buyer_id, "task_question", { data: { task: task.title, question }, link: `/tasks/${task.id}` });
  refresh(task.id);
  return { ok: true };
}

/** The buyer answers a question; every provider sees the answer. */
export async function answerQuestion(_prev: TaskFormState, fd: FormData): Promise<TaskFormState> {
  const t = await getDictionary();
  const w = t.tasks;
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  const answer = str(fd, "answer", 1200);
  if (answer.length < 1 || answer.length > 1000) return { error: w.errAnswer };
  const admin = createAdminClient();
  const questionId = str(fd, "question_id", 40);
  if (!isUuid(questionId)) return { error: w.errNotFound };
  const { data } = await admin
    .from("task_questions")
    .select("id, answer, hidden_at, seller:seller_profiles(user_id), task:tasks(id, buyer_id, title, status)")
    .eq("id", questionId)
    .maybeSingle();
  const q = data as unknown as {
    id: string;
    answer: string | null;
    hidden_at: string | null;
    seller: { user_id: string } | null;
    task: { id: string; buyer_id: string; title: string; status: string } | null;
  } | null;
  if (!q || q.hidden_at || q.task?.buyer_id !== user.id) return { error: w.errNotFound };
  if (q.task.status !== "open") return { error: w.errClosed };
  const problem = await textProblem([answer], { contacts: true });
  if (problem) return { error: problem };
  const { error } = await admin
    .from("task_questions")
    .update({ answer, answered_at: new Date().toISOString() })
    .eq("id", q.id);
  if (error) return { error: w.errSave };
  if (!q.answer) await notify(q.seller?.user_id, "task_answer", { data: { task: q.task.title }, link: `/tasks/${q.task.id}` });
  refresh(q.task.id);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

/** A provider sends an offer on an open task, or changes the one they sent. */
export async function saveOffer(_prev: TaskFormState, fd: FormData): Promise<TaskFormState> {
  const t = await getDictionary();
  const w = t.tasks;
  const paused = await maintenanceMessage();
  if (paused) return { error: paused };
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  const admin = createAdminClient();
  const task = await loadTask(admin, str(fd, "task_id", 40));
  if (!task) return { error: w.errNotFound };
  if (task.status !== "open" || (task.expires_at && new Date(task.expires_at) <= new Date())) return { error: w.errClosed };
  if (task.buyer_id === user.id) return { error: w.errOwn };
  const seller = await mySeller(admin, user.id);
  if (!seller || !seller.nic_verified || seller.suspended) return { error: w.errNic };
  if (seller.profile_public === false) return { error: w.errPrivate };

  const serviceId = str(fd, "service_id", 40);
  const unit = str(fd, "price_unit", 5) === "hour" ? "hour" : "job";
  const amount = Math.round(Number(str(fd, "amount", 20).replace(/[,\s]/g, "")));
  const hours = unit === "hour" ? Number(str(fd, "hours", 5)) : null;
  const date = str(fd, "start_date", 10);
  const time = str(fd, "start_time", 5);
  const message = str(fd, "message", 1200);

  if (!isUuid(serviceId)) return { error: w.errAd };
  if (!Number.isFinite(amount) || amount < 100 || amount > 10_000_000) return { error: w.errAmount };
  if (unit === "hour" && (!hours || hours < 1 || hours > 12 || (hours * 2) % 1 !== 0)) return { error: w.errHours };
  if (message.length < 10 || message.length > 1000) return { error: w.errMessage };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: w.errStart };
  const startAt = new Date(`${date}T${time}:00+05:30`);
  const ms = startAt.getTime();
  if (
    Number.isNaN(ms) ||
    ms < Date.now() + OFFER_MIN_LEAD_HOURS * 3600_000 ||
    ms > Date.now() + TASK_MAX_DAYS * 86400_000
  ) {
    return { error: w.errStart };
  }
  const problem = await textProblem([message], { contacts: true });
  if (problem) return { error: problem };

  const { data: ad } = await admin
    .from("services")
    .select("id")
    .eq("id", serviceId)
    .eq("seller_id", seller.id)
    .eq("category_id", task.category_id)
    .eq("status", "active")
    .is("deleted_at", null)
    .maybeSingle();
  if (!ad) return { error: w.errAd };

  // Sewa's service hours and the provider's own days, hours and holidays.
  const { data: late } = await admin.rpc("booking_time_problem", {
    p_seller: seller.id,
    p_start: startAt.toISOString(),
    p_hours: hours ?? 1,
  });
  if (late) return { error: timeProblemText(late as TimeProblem, t.booking.create) };

  // An offer far below the price guide is flagged for the console.
  const total = offerTotal({ price_unit: unit, amount, hours });
  const { data: guide } = await admin
    .from("price_guides")
    .select("low")
    .eq("category_id", task.category_id)
    .is("subcategory_id", null)
    .maybeSingle();
  const lowPrice = guide ? total < Number((guide as { low: number }).low) / 2 : false;

  const fields = {
    service_id: serviceId,
    price_unit: unit,
    amount,
    hours,
    message,
    start_at: startAt.toISOString(),
    low_price: lowPrice,
  };
  const { data: existing } = await admin
    .from("task_offers")
    .select("id")
    .eq("task_id", task.id)
    .eq("seller_id", seller.id)
    .eq("status", "active")
    .maybeSingle();

  const mapError = (code?: string) =>
    code === "P0006" ? w.errDaily : code === "P0005" ? w.errClosed : code === "P0001" ? w.errNic : w.errSave;

  if (existing) {
    const { error } = await admin.from("task_offers").update(fields).eq("id", (existing as { id: string }).id).eq("status", "active");
    if (error) return { error: mapError(error.code) };
    refresh(task.id);
    return { ok: true, updated: true };
  }
  if (!(await allow(`task-offer:${user.id}`, 40, 3600))) return { error: await tooMany() };
  const { error } = await admin.from("task_offers").insert({ ...fields, task_id: task.id, seller_id: seller.id });
  if (error) return { error: mapError(error.code) };
  const { data: prof } = await admin.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  await notify(task.buyer_id, "task_offer", {
    data: { task: task.title, name: (prof as { full_name: string | null } | null)?.full_name ?? "", amount: total },
    link: `/tasks/${task.id}`,
  });
  refresh(task.id);
  return { ok: true };
}

/** A provider takes back their offer while the task is open. */
export async function withdrawOffer(offerId: string): Promise<TaskFormState> {
  const t = await getDictionary();
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  if (!isUuid(offerId)) return { error: t.tasks.errOfferGone };
  const admin = createAdminClient();
  const seller = await mySeller(admin, user.id);
  if (!seller) return { error: t.tasks.errOfferGone };
  const { data } = await admin
    .from("task_offers")
    .update({ status: "withdrawn" })
    .eq("id", offerId)
    .eq("seller_id", seller.id)
    .eq("status", "active")
    .select("task_id");
  const row = (data ?? [])[0] as { task_id: string } | undefined;
  if (!row) return { error: t.tasks.errOfferGone };
  refresh(row.task_id);
  return { ok: true };
}

/**
 * The buyer accepts an offer: a booking is made from it at the offer's price
 * and time, and the buyer goes to pay. Once the payment arrives the booking
 * starts already accepted (see the PayHere webhook and settleTaskPayment).
 */
export async function acceptOffer(_prev: TaskFormState, fd: FormData): Promise<TaskFormState> {
  const t = await getDictionary();
  const w = t.tasks;
  const user = await me();
  if (!user) return { error: t.common.signedOut };
  const paused = await blockedBy("bookings");
  if (paused) return { error: paused };
  const location = str(fd, "location", 400);
  const notes = str(fd, "notes", 1200);
  if (location.length < 5 || location.length > 300) return { error: w.errAddress };
  if (notes.length > 1000) return { error: t.booking.create.shorten };
  const problem = (await textProblem([location])) ?? (await textProblem([notes], { contacts: true }));
  if (problem) return { error: problem };

  const admin = createAdminClient();
  const offerId = str(fd, "offer_id", 40);
  if (!isUuid(offerId)) return { error: w.errOfferGone };
  const { data } = await admin
    .from("task_offers")
    .select(
      "id, task_id, seller_id, service_id, price_unit, amount, hours, start_at, status, task:tasks!task_offers_task_id_fkey(id, buyer_id, status, expires_at), seller:seller_profiles(user_id, commission_rate, suspended, profile_public), service:services(status, deleted_at)",
    )
    .eq("id", offerId)
    .maybeSingle();
  const offer = data as unknown as {
    id: string;
    task_id: string;
    seller_id: string;
    service_id: string;
    price_unit: "job" | "hour";
    amount: number;
    hours: number | null;
    start_at: string;
    status: string;
    task: { id: string; buyer_id: string; status: string; expires_at: string | null } | null;
    seller: { user_id: string; commission_rate: number; suspended: boolean; profile_public: boolean } | null;
    service: { status: string; deleted_at: string | null } | null;
  } | null;
  if (!offer || offer.task?.buyer_id !== user.id) return { error: w.errOfferGone };
  if (offer.task.status !== "open") return { error: w.errClosed };
  if (offer.status !== "active" || !offer.seller || offer.seller.suspended || offer.seller.profile_public === false || offer.service?.status !== "active" || offer.service.deleted_at) {
    return { error: w.errOfferGone };
  }
  if (new Date(offer.start_at).getTime() < Date.now() + 30 * 60_000) return { error: w.errOfferTime };
  if (!(await allow(`booking:${user.id}`, 10, 3600))) return { error: await tooMany() };

  const { data: block } = await admin
    .from("blocks")
    .select("blocker_id")
    .or(
      `and(blocker_id.eq.${user.id},blocked_id.eq.${offer.seller.user_id}),and(blocker_id.eq.${offer.seller.user_id},blocked_id.eq.${user.id})`,
    )
    .limit(1)
    .maybeSingle();
  if (block) return { error: w.errOfferGone };

  const commissionRate = Number(offer.seller.commission_rate ?? 0.1);
  const hourly = offer.price_unit === "hour";
  const fees = computeFees(offerTotal(offer), commissionRate);
  const { data: booking, error } = await admin
    .from("bookings")
    .insert({
      buyer_id: user.id,
      seller_id: offer.seller_id,
      service_id: offer.service_id,
      package_id: null,
      task_id: offer.task_id,
      offer_id: offer.id,
      status: "pending",
      scheduled_at: offer.start_at,
      duration_hours: hourly ? Number(offer.hours) : 1,
      price_unit: offer.price_unit,
      hourly_rate: hourly ? Number(offer.amount) : null,
      min_hours: hourly ? Number(offer.hours) : null,
      paid_hours: hourly ? Number(offer.hours) : null,
      commission_rate: commissionRate,
      location,
      notes: notes || null,
      service_amount: fees.serviceAmount,
      buyer_fee: fees.buyerFee,
      total_charged: fees.totalCharged,
      seller_commission: fees.sellerCommission,
      guarantee_reserve: fees.guaranteeReserve,
      seller_net: fees.sellerNet,
      platform_net: fees.platformNet,
    })
    .select("id")
    .single();
  if (error || !booking) return { error: w.errOfferTime };
  redirect(`/pay/${(booking as { id: string }).id}`);
}
