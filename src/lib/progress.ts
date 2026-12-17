import type { AssignmentStatus } from "./types";

/** Completed / total x 100, rounded. No assignments means 0 %, never a division error. */
export function completionPercent(completed: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.round((completed / total) * 100);
}

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
};

/** Today's date as YYYY-MM-DD in India time. Due dates are plain dates, and Nurche works in IST. */
export function todayIST(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isOverdue(status: AssignmentStatus, dueDate: string | null, now = new Date()): boolean {
  if (!dueDate || status === "completed") return false;
  return dueDate < todayIST(now);
}
