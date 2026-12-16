import type { TaskStatus } from "@/lib/tasks";

/** A task's state in the console, used by the list and the task page. */
export const TASK_STATES: Record<TaskStatus, { label: string; variant: "neutral" | "success" | "warning" | "danger" | "brand" }> = {
  review: { label: "Waiting for Review", variant: "brand" },
  changes: { label: "Changes Needed", variant: "warning" },
  open: { label: "Open for Offers", variant: "success" },
  assigned: { label: "Booked", variant: "success" },
  closed: { label: "Closed", variant: "neutral" },
  expired: { label: "Expired", variant: "neutral" },
  removed: { label: "Removed", variant: "danger" },
};
