import type { Dictionary } from "@/i18n/dictionaries";
import type { TaskStatus } from "@/lib/tasks";

/** A task's state in words, for its badge. */
export function taskStateLabel(status: TaskStatus, w: Dictionary["tasks"]): string {
  return {
    review: w.stateReview,
    changes: w.stateChanges,
    open: w.stateOpen,
    assigned: w.stateAssigned,
    closed: w.stateClosed,
    expired: w.stateExpired,
    removed: w.stateRemoved,
  }[status];
}

/** When the buyer wants the job done, in words. */
export function taskWhenLabel(
  task: { when_type: string; when_date: string | null; time_of_day: string },
  w: Dictionary["tasks"],
  formatDay: (d: string) => string,
): string {
  const day =
    task.when_type === "on" && task.when_date
      ? w.whenOnDate.replace("{date}", formatDay(task.when_date))
      : task.when_type === "before" && task.when_date
        ? w.whenBeforeDate.replace("{date}", formatDay(task.when_date))
        : w.whenFlex;
  const part = { morning: w.morning, afternoon: w.afternoon, evening: w.evening }[task.time_of_day];
  return part ? `${day} · ${part}` : day;
}
