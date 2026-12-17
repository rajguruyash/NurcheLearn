import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { CheckCircle2, ClipboardList, Clock, Mail, PencilLine, Percent, Phone, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ProgressBar } from "@/components/app/progress-bar";
import { StatusBadge, OverdueBadge, Pill } from "@/components/app/status-badge";
import { NoteBlock } from "@/components/app/note-block";
import { ActionButton } from "@/components/app/action-button";
import { EmptyState } from "@/components/app/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { getProfile, getTeacherAssignments, getTeacherProgress } from "@/lib/data/queries";
import { setTeacherActive } from "@/actions/teachers";
import { fmtDate } from "@/lib/format";
import { isOverdue } from "@/lib/progress";

export const metadata = { title: "Teacher profile" };

export default async function TeacherProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [teacher, progress, assignments] = await Promise.all([getProfile(id), getTeacherProgress(id), getTeacherAssignments(id)]);
  if (!teacher || teacher.role !== "teacher" || !progress) notFound();

  return (
    <>
      <PageHeader
        title={teacher.full_name}
        description="Teacher profile and training record."
        actions={
          <>
            <Link href={`/admin/assignments?teacher=${id}`} className={buttonVariants({ size: "lg" })}>
              <Plus /> Assign modules
            </Link>
            <Link href={`/admin/teachers/${id}/edit`} className={buttonVariants({ variant: "outline", size: "lg" })}>
              <PencilLine /> Edit
            </Link>
            <ActionButton
              size="lg"
              variant={teacher.is_active ? "destructive" : "secondary"}
              confirm={teacher.is_active ? `Deactivate ${teacher.full_name}? They will no longer be able to sign in.` : undefined}
              action={setTeacherActive.bind(null, id, !teacher.is_active)}
            >
              {teacher.is_active ? "Deactivate" : "Activate"}
            </ActionButton>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border bg-card p-4 text-sm shadow-sm">
        <span className="inline-flex items-center gap-2"><Mail className="size-4 text-muted-foreground" />{teacher.email}</span>
        <span className="inline-flex items-center gap-2"><Phone className="size-4 text-muted-foreground" />{teacher.phone || "No phone on file"}</span>
        <span className="text-muted-foreground">Joined {fmtDate(teacher.created_at)}</span>
        {teacher.is_active ? <Pill className="bg-emerald-50 text-emerald-800 ring-emerald-200">Active</Pill> : <Pill className="bg-slate-100 text-slate-600 ring-slate-200">Inactive</Pill>}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Assigned modules" value={progress.total_assigned} icon={ClipboardList} />
        <StatCard label="Completed" value={progress.completed} icon={CheckCircle2} tone="good" />
        <StatCard label="Pending" value={progress.pending} icon={Clock} tone="warn" hint={progress.in_progress ? `${progress.in_progress} in progress` : undefined} />
        <StatCard label="Completion" value={`${progress.completion_percent}%`} icon={Percent} tone="good" />
      </div>
      <ProgressBar value={progress.completion_percent} className="mt-4 h-2.5" label="Overall completion" />

      <h2 className="mb-3 mt-8 text-lg font-semibold">Assigned modules</h2>
      {assignments.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nothing assigned yet">Assign a training module to get this teacher started.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {assignments.map((a) => (
            <li key={a.id} className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/admin/assignments/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.module?.title}</Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Assigned {fmtDate(a.assigned_at)}
                    {a.due_date && ` · due ${fmtDate(a.due_date)}`}
                    {a.completed_at && ` · completed ${fmtDate(a.completed_at)}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isOverdue(a.status, a.due_date) && <OverdueBadge />}
                  <StatusBadge status={a.status} />
                </div>
              </div>
              {a.note ? (
                <div className="mt-3"><NoteBlock note={a.note} /></div>
              ) : a.status === "completed" ? null : (
                <p className="mt-2 text-xs text-muted-foreground">No completion note yet.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
