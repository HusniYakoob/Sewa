/**
 * When a buyer and a seller may message each other: only while they have a
 * confirmed booking together (accepted, on the way or under way, in a
 * dispute, or completed in the last 7 days). Before the seller accepts, or
 * after a cancellation, there is no chat from either side. The database
 * holds the same rule (chat_open in supabase/migrations/0026_chat_after_booking.sql).
 */
export const CHAT_STATUSES = ["accepted", "arrived", "in_progress", "disputed"] as const;
export const CHAT_DAYS_AFTER_COMPLETION = 7;

export function bookingOpensChat(status: string, completedAt: string | null | undefined): boolean {
  if ((CHAT_STATUSES as readonly string[]).includes(status)) return true;
  if (status !== "completed" || !completedAt) return false;
  return new Date(completedAt).getTime() > Date.now() - CHAT_DAYS_AFTER_COMPLETION * 24 * 3600_000;
}
