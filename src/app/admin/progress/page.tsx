import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { FilterBar } from "@/components/app/filter-bar";
import { EmptyState } from "@/components/app/empty-state";
import { ProgressBar } from "@/components/app/progress-bar";
import { Pill } from "@/components/app/status-badge";
import { listTeacherProgress } from "@/lib/data/queries";
import { param } from "@/lib/format";

export const metadata = { title: "Teacher progress" };

export default async function ProgressPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const q = param(sp.q).trim().toLowerCase();
  const filter = param(sp.filter);
  let rows = await listTeacherProgress();
  if (q) rows = rows.filter((t) => `${t.full_name} ${t.email}`.toLowerCase().includes(q));
  if (filter === "pending") rows = rows.filter((t) => t.pending > 0);
  if (filter === "complete") rows = rows.filter((t) => t.total_assigned > 0 && t.completed === t.total_assigned);
  if (filter === "none_done") rows = rows.filter((t) => t.total_assigned > 0 && t.completed === 0);
  if (filter === "unassigned") rows = rows.filter((t) => t.total_assigned === 0);

  return (
    <>
      <PageHeader title="Teacher progress" description="Computed live from assignments. Pending means not yet completed (it includes modules in progress). Open a teacher to read their completion notes." />
      <FilterBar
        action="/admin/progress"
        q={param(sp.q)}
        placeholder="Search teacher"
        selects={[{ name: "filter", label: "Filter", value: filter, options: [
          { value: "", label: "All teachers" }, { value: "pending", label: "Has pending modules" }, { value: "none_done", label: "Nothing completed yet" },
          { value: "complete", label: "Everything completed" }, { value: "unassigned", label: "No modules assigned" } ] }]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={BarChart3} title="No teachers match">Change the search or filter.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Teacher</th>
                <th className="px-4 py-3 text-right font-medium">Assigned modules</th>
                <th className="px-4 py-3 text-right font-medium">Completed</th>
                <th className="px-4 py-3 text-right font-medium">Pending</th>
                <th className="w-56 px-4 py-3 font-medium">Completion %</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((t) => (
                <tr key={t.teacher_id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/teachers/${t.teacher_id}`} className="font-medium hover:text-primary hover:underline">{t.full_name}</Link>
                    <span className="ml-2 inline-flex gap-1 align-middle">
                      {!t.is_active && <Pill className="bg-slate-100 text-slate-600 ring-slate-200">Inactive</Pill>}
                      {t.overdue > 0 && <Pill className="bg-red-50 text-red-700 ring-red-200">{t.overdue} overdue</Pill>}
                    </span>
                    <p className="text-xs text-muted-foreground">{t.email}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.total_assigned}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.completed}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.pending}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={t.completion_percent} label={`${t.full_name} completion`} />
                      <span className="w-11 text-right font-medium tabular-nums">{t.completion_percent}%</span>
                    </div>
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
