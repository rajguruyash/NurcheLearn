import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { Archive, ArchiveRestore, PencilLine, Trash2, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Prose } from "@/components/app/prose";
import { ResourceList } from "@/components/app/resource-list";
import { ActionButton } from "@/components/app/action-button";
import { DemoBadge, Pill, StatusBadge } from "@/components/app/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { getModule, listAssignments } from "@/lib/data/queries";
import { deleteModule, setModuleStatus } from "@/actions/modules";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Module" };

export default async function ModuleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [m, assignments] = await Promise.all([getModule(id), listAssignments({ moduleId: id })]);
  if (!m) notFound();
  const archived = m.status === "archived";

  return (
    <>
      <PageHeader
        title={m.title}
        description={m.description}
        actions={
          <>
            {!archived && (
              <Link href={`/admin/assignments?module=${id}`} className={buttonVariants({ size: "lg" })}>
                <UserPlus /> Assign
              </Link>
            )}
            <Link href={`/admin/modules/${id}/edit`} className={buttonVariants({ variant: "outline", size: "lg" })}>
              <PencilLine /> Edit
            </Link>
            <ActionButton size="lg" action={setModuleStatus.bind(null, id, archived ? "active" : "archived")} confirm={archived ? undefined : "Archive this module? It can no longer be assigned, and existing assignments stay as they are."}>
              {archived ? <ArchiveRestore /> : <Archive />} {archived ? "Restore" : "Archive"}
            </ActionButton>
            <ActionButton
              size="lg"
              variant="destructive"
              redirectTo="/admin/modules"
              confirm="Delete this module permanently? This only works when it has no assignments."
              action={deleteModule.bind(null, id)}
            >
              <Trash2 /> Delete
            </ActionButton>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {archived ? <Pill className="bg-slate-100 text-slate-600 ring-slate-200">Archived</Pill> : <Pill className="bg-emerald-50 text-emerald-800 ring-emerald-200">Active</Pill>}
        {m.is_demo && <DemoBadge />}
        <span>Created {fmtDate(m.created_at)} · Updated {fmtDate(m.updated_at)}</span>
      </div>

      {m.resources.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Resources</h2>
          <ResourceList resources={m.resources} />
        </section>
      )}

      <article className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <Prose>{m.content}</Prose>
      </article>

      {m.assignment_text && (
        <section className="mt-6 rounded-2xl border border-primary/30 bg-secondary/40 p-6 sm:p-8" aria-label="Assignment">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-primary">Assignment</h2>
          <Prose>{m.assignment_text}</Prose>
        </section>
      )}

      <h2 className="mb-3 mt-8 text-lg font-semibold">Assigned to ({assignments.length})</h2>
      {assignments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Not assigned to anyone yet.</p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-sm">
          {assignments.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <Link href={`/admin/assignments/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.teacher?.full_name}</Link>
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
