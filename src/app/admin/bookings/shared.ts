import type { BookingStatus } from "@/lib/supabase/types";

/** Words and rules shared by the console booking list and booking page. */

export const STATUS: Record<BookingStatus, { label: string; variant: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  pending: { label: "Requested", variant: "warning" },
  accepted: { label: "Confirmed", variant: "success" },
  declined: { label: "Declined", variant: "danger" },
  arrived: { label: "Arrived", variant: "info" },
  in_progress: { label: "In Progress", variant: "info" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "danger" },
  disputed: { label: "Disputed", variant: "warning" },
};

export const OUTCOME: Record<string, string> = {
  done: "Done with the End PIN",
  confirmed: "Confirmed done by the customer",
  auto_completed: "Completed by the timer",
  admin_completed: "Marked done in the console",
  withdrawn: "Customer withdrew the request",
  declined: "Provider declined",
  expired: "Provider did not answer in time",
  unpaid: "Never paid",
  buyer_cancelled: "Customer cancelled",
  seller_late: "Customer cancelled, provider late",
  seller_cancelled: "Provider cancelled",
  provider_no_show: "Provider did not come",
  customer_absent: "Customer not available",
  admin_cancelled: "Cancelled in the console",
};

export const EVENT: Record<string, string> = {
  requested: "Request made",
  paid: "Paid",
  pending: "Back to requested",
  accepted: "Accepted",
  declined: "Declined",
  arrived: "Provider arrived",
  in_progress: "Started with the Start PIN",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Problem reported",
  running_late: "Provider running late",
  on_way: "Provider on the way",
  notes_changed: "Customer changed the notes",
  time_change_proposed: "New time asked for",
  time_change_accepted: "New time accepted",
  time_change_declined: "New time declined",
  time_changed: "Time changed",
  alert: "Timer alert",
  note: "Note",
  charge_requested: "Payment asked for on the day",
  charge_withdrawn: "Request withdrawn",
  charge_declined: "Request declined",
  charge_paid: "Request paid",
  charge_expired: "Request not answered in 12 hours",
  billed: "Hours charged",
};

export const ACTOR: Record<string, string> = {
  buyer: "Customer",
  seller: "Provider",
  admin: "Admin",
  system: "Sewa",
};

export const ALERT: Record<string, string> = {
  not_started: "Arrived 3 hours ago and not started; both asked, admins told",
  no_end_pin: "12 hours past the planned end without the End PIN; customer asked to confirm",
};

export type WatchedBooking = {
  status: BookingStatus;
  scheduled_at: string;
  duration_hours: number | string;
  paid_at: string | null;
  arrived_at: string | null;
  started_at: string | null;
  late_eta_at: string | null;
  request_expires_at: string | null;
};

const MIN = 60_000;
const HOUR = 60 * MIN;

/**
 * Why a booking needs a look, by the same clocks the timers use, or null.
 * The timers act on their own; this list is for checking they did.
 */
export function stuckReason(b: WatchedBooking, now: number): string | null {
  const t = (s: string | null) => (s ? new Date(s).getTime() : NaN);
  if (b.status === "pending" && b.paid_at && t(b.request_expires_at) < now - 15 * MIN) {
    return "Request past its 24 hours and not closed";
  }
  if (b.status === "accepted" && !b.arrived_at && now >= t(b.late_eta_at ?? b.scheduled_at) + 30 * MIN) {
    return "Provider overdue, not arrived";
  }
  if (b.status === "arrived" && now >= Math.max(t(b.arrived_at), t(b.scheduled_at)) + 3 * HOUR) {
    return "Arrived 3 hours ago, not started";
  }
  if (
    b.status === "in_progress" &&
    b.started_at &&
    now >= t(b.started_at) + Number(b.duration_hours) * HOUR + 12 * HOUR
  ) {
    return "Running 12 hours past the planned end";
  }
  if (b.status === "disputed") return "Problem reported, waiting for a decision";
  return null;
}

/** "SW-1A2B3" from a booking id, as the customer sees it. */
export function bookingRef(id: string): string {
  return `SW-${id.slice(0, 5).toUpperCase()}`;
}

/** The current time, read outside render code. */
export function nowMs(): number {
  return Date.now();
}

export const REFUND_KIND: Record<string, string> = {
  decline: "Provider declined",
  expiry: "No answer in time",
  cancellation: "Cancelled",
  late_payment: "Paid after the request closed",
  dispute: "Dispute",
  no_show: "Provider did not come",
  customer_absent: "Customer not available",
  admin: "Cancelled in the console",
  unused_time: "Unused hours",
  charge: "Paid after the request closed",
};
