import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { ArrowLeft } from "lucide-react";
import { Prose } from "@/components/app/prose";
import { ResourceList } from "@/components/app/resource-list";
import { NoteBlock } from "@/components/app/note-block";
import { OverdueBadge, StatusBadge } from "@/components/app/status-badge";
import { createClient } from "@/lib/supabase/server";
import { getAssignment, getModule } from "@/lib/data/queries";
import { requireRole } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { isOverdue } from "@/lib/progress";
import { CompleteForm } from "./complete-form";

export const metadata = { title: "Training module" };

export default async function TeacherModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  await requireRole("teacher");
  // Row Level Security only returns assignments that belong to this teacher.
  let a = await getAssignment(id);
  if (!a) notFound();

  // Opening a module starts it: Pending -> In progress.
  if (a.status === "pending") {
    const supabase = await createClient();
    const { error } = await supabase.rpc("start_assignment", { p_assignment_id: id });
    if (!error) a = { ...a, status: "in_progress" };
  }
  const m = await getModule(a.module_id);
  if (!m) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/teacher/training" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> My training
      </Link>
      <header className="mb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <StatusBadge status={a.status} />
          {isOverdue(a.status, a.due_date) && <OverdueBadge />}
          <span className="text-xs text-muted-foreground">
            Assigned {fmtDate(a.assigned_at)}
            {a.due_date && ` · due ${fmtDate(a.due_date)}`}
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{m.title}</h1>
        <p className="mt-2 text-base text-muted-foreground">{m.description}</p>
      </header>

      {m.resources.length > 0 && (
        <section className="mb-8" aria-label="Resources">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Watch and read</h2>
          <ResourceList resources={m.resources} />
        </section>
      )}

      <article className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <Prose>{m.content}</Prose>
      </article>

      {m.assignment_text && (
        <section className="mt-8 rounded-2xl border border-primary/30 bg-secondary/40 p-6 sm:p-8" aria-label="Assignment">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-primary">Assignment</h2>
          <p className="mb-4 text-sm text-muted-foreground">Do this, then write your answers in the completion note below.</p>
          <Prose>{m.assignment_text}</Prose>
        </section>
      )}

      <section className="mt-8" aria-label="Completion">
        {a.status === "completed" && a.note ? (
          <>
            <h2 className="mb-3 font-semibold">You completed this on {fmtDate(a.completed_at)}</h2>
            <NoteBlock note={a.note} />
          </>
        ) : (
          <CompleteForm assignmentId={a.id} />
        )}
      </section>
    </div>
  );
}
