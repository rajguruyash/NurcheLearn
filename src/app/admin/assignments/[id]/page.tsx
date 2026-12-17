import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge, OverdueBadge } from "@/components/app/status-badge";
import { NoteBlock } from "@/components/app/note-block";
import { getAssignment } from "@/lib/data/queries";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { isOverdue } from "@/lib/progress";

export const metadata = { title: "Assignment" };

export default async function AssignmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const a = await getAssignment(id);
  if (!a) notFound();
  const rows: [string, React.ReactNode][] = [
    ["Teacher", <Link key="t" href={`/admin/teachers/${a.teacher_id}`} className="text-primary hover:underline">{a.teacher?.full_name} · {a.teacher?.email}</Link>],
    ["Module", <Link key="m" href={`/admin/modules/${a.module_id}`} className="text-primary hover:underline">{a.module?.title}</Link>],
    ["Assigned", fmtDateTime(a.assigned_at)],
    ["Due date", fmtDate(a.due_date)],
    ["Started", fmtDateTime(a.started_at)],
    ["Completed", fmtDateTime(a.completed_at)],
  ];
  return (
    <>
      <Link href="/admin/assignments" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All assignments
      </Link>
      <PageHeader
        title={a.module?.title ?? "Assignment"}
        description={a.module?.description}
        actions={
          <span className="flex items-center gap-2">
            {isOverdue(a.status, a.due_date) && <OverdueBadge />}
            <StatusBadge status={a.status} />
          </span>
        }
      />
      <dl className="mb-6 grid gap-px overflow-hidden rounded-2xl border bg-border shadow-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="bg-card px-4 py-3">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 text-sm font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-3 text-lg font-semibold">Teacher&apos;s completion note</h2>
      {a.note ? <NoteBlock note={a.note} /> : <p className="text-sm text-muted-foreground">No note yet. The teacher writes one when they mark the module as completed.</p>}
    </>
  );
}
