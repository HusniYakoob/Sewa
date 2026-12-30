"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, audit, isUuid } from "@/lib/server/guards";
import { cleanSquareArt } from "@/lib/server/images";
import { isOtherSubservice } from "@/lib/subcategory-art";
import { CATEGORY_ICONS } from "./icons";

const LIST = "/admin/categories";

function str(formData: FormData, key: string, max: number): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function back(path: string, msg?: string): never {
  redirect(msg ? `${path}?msg=${encodeURIComponent(msg)}` : path);
}

async function ctxOrHome() {
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  return ctx;
}

type Ctx = Awaited<ReturnType<typeof ctxOrHome>>;

/** "Air Conditioning & Cooling" → "air-conditioning-cooling". */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** A slug not yet taken in `taken`: the plain one, else -2, -3 and so on. */
function freeSlug(base: string, taken: Set<string>): string {
  const root = base || "service";
  if (!taken.has(root)) return root;
  for (let n = 2; ; n++) if (!taken.has(`${root}-${n}`)) return `${root}-${n}`;
}

/** Every page that shows categories reads them fresh after a change. */
function refresh(categoryId?: string) {
  revalidatePath(LIST);
  if (categoryId) revalidatePath(`${LIST}/${categoryId}`);
  revalidatePath("/categories", "layout");
  revalidatePath("/home");
  revalidatePath("/browse");
}

function cleanIcon(formData: FormData): string | null {
  const icon = str(formData, "icon", 40);
  return (CATEGORY_ICONS as readonly string[]).includes(icon) ? icon : null;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

/** A new category starts hidden, so buyers never see it empty. */
export async function addCategory(formData: FormData) {
  const ctx = await ctxOrHome();
  const name = str(formData, "name", 60);
  const description = str(formData, "description", 200);
  if (name.length < 3) back(LIST, "Enter a category name of at least 3 letters.");
  const { data: rows } = await ctx.admin.from("categories").select("slug, name, sort_order");
  const all = (rows ?? []) as { slug: string; name: string; sort_order: number }[];
  if (all.some((r) => r.name.toLowerCase() === name.toLowerCase())) back(LIST, `${name} is already a category.`);
  const slug = freeSlug(slugify(name), new Set(all.map((r) => r.slug)));
  const sort = all.reduce((m, r) => Math.max(m, r.sort_order), 0) + 1;
  const { data, error } = await ctx.admin
    .from("categories")
    .insert({ name, slug, description: description || null, icon: cleanIcon(formData) ?? "category", sort_order: sort, is_active: false })
    .select("id")
    .single();
  if (error || !data) back(LIST, "The category could not be added. Please try again.");
  await audit(ctx.admin, ctx.adminId, "added_category", "category", data.id, { changes: { name, slug } });
  refresh();
  back(`${LIST}/${data.id}`, "Category added. Add its service types, then show it.");
}

export async function saveCategory(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "id", 40);
  if (!isUuid(id)) back(LIST);
  const page = `${LIST}/${id}`;
  const name = str(formData, "name", 60);
  const description = str(formData, "description", 200);
  if (name.length < 3) back(page, "Enter a category name of at least 3 letters.");
  const { data: clash } = await ctx.admin.from("categories").select("id").ilike("name", name).neq("id", id).limit(1);
  if (clash?.length) back(page, `${name} is already a category.`);
  const { error } = await ctx.admin
    .from("categories")
    .update({
      name,
      description: description || null,
      icon: cleanIcon(formData) ?? "category",
      remind_months: remindMonths(formData),
    })
    .eq("id", id);
  if (error) back(page, "The changes could not be saved. Please try again.");
  await audit(ctx.admin, ctx.adminId, "edited_category", "category", id, {
    changes: { name, description, remind_months: remindMonths(formData) },
  });
  refresh(id);
  back(page, "Saved.");
}

export async function setCategoryActive(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "id", 40);
  const show = str(formData, "show", 2) === "1";
  if (!isUuid(id)) back(LIST);
  const page = str(formData, "return_to", 80) === `${LIST}/${id}` ? `${LIST}/${id}` : LIST;
  const { data: cat } = await ctx.admin.from("categories").select("slug").eq("id", id).maybeSingle();
  if (!cat) back(LIST);
  // Other Services has no service types of its own: buyers see its Other tile.
  if (show && cat.slug !== "other") {
    const { count } = await ctx.admin
      .from("subcategories")
      .select("id", { count: "exact", head: true })
      .eq("category_id", id)
      .eq("is_active", true);
    if (!count) back(page, "Add at least one service type that is shown before showing the category.");
  }
  await ctx.admin.from("categories").update({ is_active: show }).eq("id", id);
  await audit(ctx.admin, ctx.adminId, show ? "showed_category" : "hid_category", "category", id);
  refresh(id);
  back(page, show ? "Category shown to everyone." : "Category hidden. Its ads stay as they are.");
}

/** Swap places with the neighbour above or below. */
async function move(ctx: Ctx, table: "categories" | "subcategories", id: string, up: boolean, categoryId?: string) {
  let q = ctx.admin.from(table).select("id, sort_order").order("sort_order").order("name");
  if (table === "subcategories" && categoryId) q = q.eq("category_id", categoryId);
  const { data } = await q;
  const rows = (data ?? []) as { id: string; sort_order: number }[];
  const i = rows.findIndex((r) => r.id === id);
  const j = up ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j], rows[i]];
  // Renumber the whole list, so equal or missing numbers cannot stick.
  await Promise.all(
    rows.map((r, n) => (r.sort_order === n + 1 ? null : ctx.admin.from(table).update({ sort_order: n + 1 }).eq("id", r.id))),
  );
}

export async function moveCategory(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "id", 40);
  if (!isUuid(id)) back(LIST);
  await move(ctx, "categories", id, str(formData, "dir", 4) === "up");
  refresh();
  back(LIST);
}

/** Only a category no ad has ever used can be deleted; others are hidden instead. */
export async function deleteCategory(formData: FormData) {
  const ctx = await ctxOrHome();
  const id = str(formData, "id", 40);
  if (!isUuid(id)) back(LIST);
  const page = `${LIST}/${id}`;
  if (str(formData, "confirm", 20).toUpperCase() !== "DELETE") back(page, "Type DELETE to confirm.");
  const { count } = await ctx.admin.from("services").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (count) back(page, "Ads use this category, so it cannot be deleted. Hide it instead.");
  const { data: cat } = await ctx.admin.from("categories").select("name").eq("id", id).maybeSingle();
  const { error } = await ctx.admin.from("categories").delete().eq("id", id);
  if (error) back(page, "The category could not be deleted. Hide it instead.");
  await audit(ctx.admin, ctx.adminId, "deleted_category", "category", id, { note: cat?.name });
  refresh();
  back(LIST, "Category deleted.");
}

// ---------------------------------------------------------------------------
// Service types (subcategories)
// ---------------------------------------------------------------------------

/** Remind Me suggestion: one of the five choices customers see, or none. */
function remindMonths(formData: FormData): number | null {
  const n = Number(str(formData, "remind_months", 3));
  return [1, 2, 3, 6, 12].includes(n) ? n : null;
}

async function subOf(ctx: Ctx, id: string) {
  const { data } = await ctx.admin.from("subcategories").select("id, name, category_id").eq("id", id).maybeSingle();
  return data as { id: string; name: string; category_id: string } | null;
}

export async function addSub(formData: FormData) {
  const ctx = await ctxOrHome();
  const categoryId = str(formData, "category_id", 40);
  if (!isUuid(categoryId)) back(LIST);
  const page = `${LIST}/${categoryId}`;
  const name = str(formData, "name", 60);
  if (name.length < 3) back(page, "Enter a service type of at least 3 letters.");
  const { data: rows } = await ctx.admin
    .from("subcategories")
    .select("slug, name, sort_order")
    .eq("category_id", categoryId);
  const all = (rows ?? []) as { slug: string; name: string; sort_order: number }[];
  if (all.some((r) => r.name.toLowerCase() === name.toLowerCase())) back(page, `${name} is already in this category.`);
  const slug = freeSlug(slugify(name), new Set(all.map((r) => r.slug)));
  const sort = all.reduce((m, r) => Math.max(m, r.sort_order), 0) + 1;
  const { data, error } = await ctx.admin
    .from("subcategories")
    .insert({ category_id: categoryId, name, slug, sort_order: sort, is_active: true })
    .select("id")
    .single();
  if (error || !data) back(page, "The service type could not be added. Please try again.");
  await audit(ctx.admin, ctx.adminId, "added_subcategory", "subcategory", data.id, { changes: { name, slug } });
  refresh(categoryId);
  back(page, `${name} added.`);
}

export async function renameSub(formData: FormData) {
  const ctx = await ctxOrHome();
  const sub = await subOf(ctx, str(formData, "id", 40));
  if (!sub) back(LIST);
  const page = `${LIST}/${sub.category_id}`;
  const name = str(formData, "name", 60);
  if (name.length < 3) back(page, "Enter a service type of at least 3 letters.");
  const months = remindMonths(formData);
  const { data: clash } = await ctx.admin
    .from("subcategories")
    .select("id")
    .eq("category_id", sub.category_id)
    .ilike("name", name)
    .neq("id", sub.id)
    .limit(1);
  if (clash?.length) back(page, `${name} is already in this category.`);
  await ctx.admin.from("subcategories").update({ name, remind_months: months }).eq("id", sub.id);
  await audit(ctx.admin, ctx.adminId, "renamed_subcategory", "subcategory", sub.id, {
    changes: { from: sub.name, to: name, remind_months: months },
  });
  refresh(sub.category_id);
  back(page, "Saved.");
}

export async function setSubActive(formData: FormData) {
  const ctx = await ctxOrHome();
  const sub = await subOf(ctx, str(formData, "id", 40));
  if (!sub) back(LIST);
  const show = str(formData, "show", 2) === "1";
  await ctx.admin.from("subcategories").update({ is_active: show }).eq("id", sub.id);
  await audit(ctx.admin, ctx.adminId, show ? "showed_subcategory" : "hid_subcategory", "subcategory", sub.id);
  refresh(sub.category_id);
  back(`${LIST}/${sub.category_id}`, show ? `${sub.name} shown.` : `${sub.name} hidden. Its ads stay as they are.`);
}

export async function moveSub(formData: FormData) {
  const ctx = await ctxOrHome();
  const sub = await subOf(ctx, str(formData, "id", 40));
  if (!sub) back(LIST);
  await move(ctx, "subcategories", sub.id, str(formData, "dir", 4) === "up", sub.category_id);
  refresh(sub.category_id);
  back(`${LIST}/${sub.category_id}`);
}

/** Only a service type no ad has used can be deleted; its price guide goes with it. */
export async function deleteSub(formData: FormData) {
  const ctx = await ctxOrHome();
  const sub = await subOf(ctx, str(formData, "id", 40));
  if (!sub) back(LIST);
  const page = `${LIST}/${sub.category_id}`;
  const { count } = await ctx.admin
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("subcategory_id", sub.id);
  if (count) back(page, `Ads use ${sub.name}, so it cannot be deleted. Hide it instead.`);
  const { error } = await ctx.admin.from("subcategories").delete().eq("id", sub.id);
  if (error) back(page, `${sub.name} could not be deleted. Hide it instead.`);
  await audit(ctx.admin, ctx.adminId, "deleted_subcategory", "subcategory", sub.id, { note: sub.name });
  refresh(sub.category_id);
  back(page, `${sub.name} deleted.`);
}

// ---------------------------------------------------------------------------
// Pictures (categories and service types)
// ---------------------------------------------------------------------------

export type ImageState = { error?: string; ok?: boolean };

const BUCKET = "catalog-art";

/** The stored file behind one of our public links, to remove it when replaced. */
function storedPath(url: string | null | undefined): string | null {
  const m = url?.match(/\/storage\/v1\/object\/public\/catalog-art\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Upload or remove the picture of a category or a service type. The file is
 * cropped square and stored as WebP; the old file is removed once the new one
 * is saved. With no file (`remove`), the app goes back to Sewa's artwork.
 */
export async function setCatalogImage(formData: FormData): Promise<ImageState> {
  const ctx = await requireAdmin("setup");
  if (!ctx) return { error: "Please sign in again." };
  const kind = str(formData, "kind", 12) === "sub" ? "sub" : "category";
  const id = str(formData, "id", 40);
  if (!isUuid(id)) return { error: "This item could not be found." };
  const table = kind === "sub" ? "subcategories" : "categories";

  const { data: row, error: readErr } = await ctx.admin.from(table).select("*").eq("id", id).maybeSingle();
  if (readErr || !row) return { error: "This item could not be found." };
  if (!("image_url" in row)) {
    return { error: "Pictures need the latest database update first. Ask for migration 0027 to be applied." };
  }
  const before = (row as { image_url: string | null }).image_url;
  const categoryId = kind === "sub" ? (row as { category_id: string }).category_id : id;

  let url: string | null = null;
  if (str(formData, "remove", 2) !== "1") {
    if (kind === "sub" && isOtherSubservice(row.slug, row.name)) {
      return { error: "Other service types share the Sewa service photo." };
    }
    const img = await cleanSquareArt(formData.get("file"), kind === "sub" ? 640 : 1200);
    if (!img.ok) return { error: img.error };
    const path = `${kind === "sub" ? "service-types" : "categories"}/${id}-${Date.now()}.webp`;
    const { error: upErr } = await ctx.admin.storage
      .from(BUCKET)
      .upload(path, img.data, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
    if (upErr) return { error: "The picture could not be saved. Please try again." };
    url = ctx.admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  const { error } = await ctx.admin.from(table).update({ image_url: url }).eq("id", id);
  if (error) return { error: "The picture could not be saved. Please try again." };
  const old = storedPath(before);
  if (old) await ctx.admin.storage.from(BUCKET).remove([old]);
  await audit(ctx.admin, ctx.adminId, url ? "set_catalog_image" : "removed_catalog_image", kind === "sub" ? "subcategory" : "category", id, {
    note: (row as { name: string }).name,
  });
  refresh(categoryId);
  return { ok: true };
}
