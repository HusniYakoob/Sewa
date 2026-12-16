/**
 * Post a Task: shared rules and small helpers (safe on the server and in the
 * browser). The database keeps the same limits (migration 0029).
 */

/** Most photos a task may have (the database allows 6; the app asks for up to 5). */
export const MAX_TASK_PHOTOS = 5;
/** Days a task stays open for offers once Sewa approves it. */
export const TASK_OPEN_DAYS = 3;
/** Most tasks a buyer may have waiting or open at once. */
export const MAX_OPEN_TASKS = 3;
/** How far ahead a task's date, or an offer's start, may be. */
export const TASK_MAX_DAYS = 90;
/** An offer must start at least this long after it is sent. */
export const OFFER_MIN_LEAD_HOURS = 2;
/** Providers this far from the task (km) still see it in Tasks Near You. */
export const TASK_NEAR_KM = 30;

export type TaskStatus = "review" | "changes" | "open" | "assigned" | "closed" | "expired" | "removed";
export type OfferStatus = "active" | "withdrawn" | "accepted" | "declined" | "removed";
export type WhenType = "on" | "before" | "flexible";
export type TimeOfDay = "morning" | "afternoon" | "evening" | "any";

export const TASK_BADGE: Record<TaskStatus, "success" | "neutral" | "warning" | "danger" | "brand"> = {
  review: "brand",
  changes: "warning",
  open: "success",
  assigned: "success",
  closed: "neutral",
  expired: "neutral",
  removed: "danger",
};

/** Public link of a photo in the task-photos bucket (path is "tasks/<task id>/<file>"). */
export function taskPhotoUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const safe = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/task-photos/${safe}`;
}

/** What an offer comes to before Sewa's buyer fee. */
export function offerTotal(o: { price_unit: string; amount: number; hours: number | null }): number {
  return o.price_unit === "hour" ? Number(o.amount) * Number(o.hours ?? 1) : Number(o.amount);
}

/** Distance in km between two points. */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Start times a provider can offer: 7:00 to 20:00 in half hours (Sewa's service hours). */
export const OFFER_TIMES: string[] = Array.from({ length: 27 }, (_, i) => {
  const m = 7 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});
