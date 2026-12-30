/**
 * What the chat thread shows besides messages: booking cards and short notes
 * such as "Booking accepted". Plain module so the server page and the client
 * thread can both use it.
 */
import type { BookingStatus } from "@/lib/supabase/types";

/** Booking events shown as a short note in the thread. */
export const NOTE_KINDS = [
  "accepted",
  "declined",
  "time_change_proposed",
  "time_change_accepted",
  "time_change_declined",
  "time_changed",
  "on_way",
  "running_late",
  "arrived",
  "in_progress",
  "completed",
  "cancelled",
  "disputed",
] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export const NOTE_ICON: Record<NoteKind, string> = {
  accepted: "check_circle",
  declined: "cancel",
  time_change_proposed: "schedule",
  time_change_accepted: "event_available",
  time_change_declined: "event_busy",
  time_changed: "schedule",
  on_way: "directions_car",
  running_late: "hourglass_top",
  arrived: "location_on",
  in_progress: "play_circle",
  completed: "task_alt",
  cancelled: "cancel",
  disputed: "flag",
};

export const STATUS_VARIANT: Record<BookingStatus, "neutral" | "success" | "warning" | "danger" | "info"> = {
  pending: "warning",
  accepted: "success",
  declined: "danger",
  arrived: "info",
  in_progress: "info",
  completed: "success",
  cancelled: "danger",
  disputed: "warning",
};

/** Cards and notes in the thread are written by Sewa, not by either person. */
export const SYSTEM_SENDER = "sewa";

/** A booking between these two people, shown as a card in the thread. */
export interface ChatBooking {
  id: string;
  status: BookingStatus;
  scheduled_at: string;
  /** When it was booked and paid, which is where the card sits. */
  at: string;
  title: string;
  art: string | null;
}

