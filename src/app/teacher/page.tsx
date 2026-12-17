import Link from "next/link";
import { CheckCircle2, ClipboardList, Clock, GraduationCap, Percent } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { ProgressBar } from "@/components/app/progress-bar";
import { EmptyState } from "@/components/app/empty-state";
import { TeacherModuleCard } from "@/components/app/module-card";
import { requireRole } from "@/lib/auth";
import { getTeacherAssignments } from "@/lib/data/queries";
import { completionPercent } from "@/lib/progress";

export const metadata = { title: "My dashboard" };

export default async function TeacherDashboard() {
  const profile = await requireRole("teacher");
  const assignments = await getTeacherAssignments(profile.id);
  const total = assignments.length;
  const completed = assignments.filter((a) => a.status === "completed").length;
  const percent = completionPercent(completed, total);
  const open = assignments.filter((a) => a.status !== "completed");

  return (
    <>
      <PageHeader title={`Welcome, ${profile.full_name.split(" ")[0]}`} description="Finish your assigned training before you start live classes." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Assigned modules" value={total} icon={ClipboardList} />
        <StatCard label="Completed" value={completed} icon={CheckCircle2} tone="good" />
        <StatCard label="Pending" value={total - completed} icon={Clock} tone="warn" />
        <StatCard label="Completion" value={`${percent}%`} icon={Percent} tone="good" />
      </div>
      <ProgressBar value={percent} className="mt-4 h-2.5" label="Overall completion" />

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Your training</h2>
        <Link href="/teacher/training" className="text-sm text-primary hover:underline">See everything</Link>
      </div>
      {total === 0 ? (
        <EmptyState icon={GraduationCap} title="No training assigned yet">An admin will assign modules to you. They will appear here.</EmptyState>
      ) : open.length === 0 ? (
        <EmptyState icon={CheckCircle2} title="You have completed all your training">Nice work. You can re-read any module from My training.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {open.map((a) => <TeacherModuleCard key={a.id} a={a} />)}
        </div>
      )}
    </>
  );
}
