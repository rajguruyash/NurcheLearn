import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { FilterBar } from "@/components/app/filter-bar";
import { EmptyState } from "@/components/app/empty-state";
import { ProgressBar } from "@/components/app/progress-bar";
import { Pill } from "@/components/app/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { listTeacherProgress } from "@/lib/data/queries";
import { param } from "@/lib/format";

export const metadata = { title: "Teachers" };

export default async function TeachersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const q = param(sp.q).trim().toLowerCase();
  const state = param(sp.state);
  const progress = param(sp.progress);
  let rows = await listTeacherProgress();
  if (q) rows = rows.filter((t) => `${t.full_name} ${t.email} ${t.phone ?? ""}`.toLowerCase().includes(q));
  if (state === "active") rows = rows.filter((t) => t.is_active);
  if (state === "inactive") rows = rows.filter((t) => !t.is_active);
  if (progress === "none") rows = rows.filter((t) => t.total_assigned === 0);
  if (progress === "not_started") rows = rows.filter((t) => t.total_assigned > 0 && t.completed === 0);
  if (progress === "partial") rows = rows.filter((t) => t.completed > 0 && t.completed < t.total_assigned);
  if (progress === "complete") rows = rows.filter((t) => t.total_assigned > 0 && t.completed === t.total_assigned);

  return (
    <>
      <PageHeader
        title="Teachers"
        description="Add teachers, keep their details current, and open a profile to see their training."
        actions={
          <Link href="/admin/teachers/new" className={buttonVariants({ size: "lg" })}>
            <UserPlus /> Add teacher
          </Link>
        }
      />
      <FilterBar
        action="/admin/teachers"
        q={param(sp.q)}
        placeholder="Search name, email or phone"
        selects={[
          { name: "state", label: "Account state", value: state, options: [{ value: "", label: "All accounts" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] },
          { name: "progress", label: "Training state", value: progress, options: [
            { value: "", label: "Any progress" }, { value: "none", label: "Nothing assigned" }, { value: "not_started", label: "No module completed" },
            { value: "partial", label: "Partly completed" }, { value: "complete", label: "All completed" } ] },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={Users} title="No teachers match">Try clearing the filters, or add a new teacher.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Teacher</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Completed</th>
                <th className="px-4 py-3 font-medium w-48">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((t) => (
                <tr key={t.teacher_id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link href={`/admin/teachers/${t.teacher_id}`} className="font-medium text-foreground hover:text-primary hover:underline">{t.full_name}</Link>
                    <p className="text-xs text-muted-foreground">{t.email}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{t.phone || "—"}</td>
                  <td className="px-4 py-3">
                    {t.is_active ? <Pill className="bg-emerald-50 text-emerald-800 ring-emerald-200">Active</Pill> : <Pill className="bg-slate-100 text-slate-600 ring-slate-200">Inactive</Pill>}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{t.completed} / {t.total_assigned}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={t.completion_percent} label={`${t.full_name} completion`} />
                      <span className="w-10 text-right tabular-nums">{t.completion_percent}%</span>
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
