import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { FilterBar } from "@/components/app/filter-bar";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge, OverdueBadge } from "@/components/app/status-badge";
import { ActionButton } from "@/components/app/action-button";
import { listAssignments, listModules, listTeacherProgress } from "@/lib/data/queries";
import { unassign } from "@/actions/assignments";
import { fmtDate, param } from "@/lib/format";
import { isOverdue } from "@/lib/progress";
import { AssignForm } from "./assign-form";

export const metadata = { title: "Assignments" };

export default async function AssignmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const q = param(sp.q).trim().toLowerCase();
  const status = param(sp.status);
  const [all, teachers, modules] = await Promise.all([listAssignments(), listTeacherProgress(), listModules()]);

  let rows = all;
  if (status === "overdue") rows = rows.filter((a) => isOverdue(a.status, a.due_date));
  else if (status) rows = rows.filter((a) => a.status === status);
  if (q) rows = rows.filter((a) => `${a.teacher?.full_name} ${a.teacher?.email} ${a.module?.title}`.toLowerCase().includes(q));

  return (
    <>
      <PageHeader title="Assignments" description="Assign modules to one or many teachers at once, then follow each assignment's status." />
      <AssignForm
        teachers={teachers.filter((t) => t.is_active).map((t) => ({ id: t.teacher_id, label: t.full_name, sub: t.email }))}
        modules={modules.filter((m) => m.status === "active").map((m) => ({ id: m.id, label: m.title }))}
        preTeacher={param(sp.teacher) || undefined}
        preModule={param(sp.module) || undefined}
      />

      <h2 className="mb-3 text-lg font-semibold">All assignments ({all.length})</h2>
      <FilterBar
        action="/admin/assignments"
        q={param(sp.q)}
        placeholder="Search teacher or module"
        selects={[{ name: "status", label: "Status", value: status, options: [
          { value: "", label: "Any status" }, { value: "pending", label: "Pending" }, { value: "in_progress", label: "In progress" }, { value: "completed", label: "Completed" }, { value: "overdue", label: "Overdue" } ] }]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No assignments found">Assign a module above, or change the filters.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Teacher</th>
                <th className="px-4 py-3 font-medium">Module</th>
                <th className="px-4 py-3 font-medium">Assigned</th>
                <th className="px-4 py-3 font-medium">Due</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/teachers/${a.teacher_id}`} className="font-medium hover:text-primary hover:underline">{a.teacher?.full_name}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/assignments/${a.id}`} className="hover:text-primary hover:underline">{a.module?.title}</Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{fmtDate(a.assigned_at)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{fmtDate(a.due_date)}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1.5">
                      <StatusBadge status={a.status} />
                      {isOverdue(a.status, a.due_date) && <OverdueBadge />}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {a.status !== "completed" && (
                      <ActionButton size="xs" variant="ghost" confirm="Remove this assignment?" action={unassign.bind(null, a.id)}>Remove</ActionButton>
                    )}
                    {a.note && <Link href={`/admin/assignments/${a.id}`} className="text-xs text-primary hover:underline">Read note</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
