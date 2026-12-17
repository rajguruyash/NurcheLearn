import { cn } from "@/lib/utils";
import { STATUS_LABEL } from "@/lib/progress";
import type { AssignmentStatus } from "@/lib/types";

const styles: Record<AssignmentStatus, string> = {
  pending: "bg-slate-100 text-slate-700 ring-slate-200",
  in_progress: "bg-amber-50 text-amber-800 ring-amber-200",
  completed: "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

export function Pill({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: AssignmentStatus }) {
  return <Pill className={styles[status]}>{STATUS_LABEL[status]}</Pill>;
}

export function OverdueBadge() {
  return <Pill className="bg-red-50 text-red-700 ring-red-200">Overdue</Pill>;
}

export function DemoBadge() {
  return <Pill className="bg-sky-50 text-sky-700 ring-sky-200">Demo content</Pill>;
}
