import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { TeacherModuleCard } from "@/components/app/module-card";
import { requireRole } from "@/lib/auth";
import { getTeacherAssignments } from "@/lib/data/queries";
import { param } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "My training" };

const TABS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
];

export default async function MyTrainingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const profile = await requireRole("teacher");
  const status = param((await searchParams).status);
  const all = await getTeacherAssignments(profile.id);
  const rows = status ? all.filter((a) => a.status === status) : all;
  const count = (v: string) => (v ? all.filter((a) => a.status === v).length : all.length);

  return (
    <>
      <PageHeader title="My training" description="Everything assigned to you. Open a module to read it, then mark it completed with a short note." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value ? `/teacher/training?status=${t.value}` : "/teacher/training"}
            role="tab"
            aria-selected={status === t.value}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
              status === t.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted",
            )}
          >
            {t.label} <span className="opacity-70">{count(t.value)}</span>
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={GraduationCap} title={all.length ? "Nothing in this view" : "No training assigned yet"}>
          {all.length ? "Try another status." : "An admin will assign modules to you."}
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((a) => <TeacherModuleCard key={a.id} a={a} />)}
        </div>
      )}
    </>
  );
}
