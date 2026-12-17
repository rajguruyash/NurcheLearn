import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { OverdueBadge, StatusBadge } from "@/components/app/status-badge";
import { fmtDate } from "@/lib/format";
import { isOverdue } from "@/lib/progress";
import type { AssignmentRow } from "@/lib/types";

export function TeacherModuleCard({ a }: { a: AssignmentRow }) {
  const action = a.status === "pending" ? "Start" : a.status === "in_progress" ? "Continue" : "Review";
  return (
    <Link
      href={`/teacher/training/${a.id}`}
      className="group flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition hover:border-primary/50 hover:shadow"
    >
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={a.status} />
        {isOverdue(a.status, a.due_date) && <OverdueBadge />}
      </div>
      <h3 className="mt-3 font-semibold leading-snug">{a.module?.title}</h3>
      <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted-foreground">{a.module?.description}</p>
      <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-3.5" />
          {a.status === "completed" ? `Completed ${fmtDate(a.completed_at)}` : a.due_date ? `Due ${fmtDate(a.due_date)}` : `Assigned ${fmtDate(a.assigned_at)}`}
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
          {action} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
