import Link from "next/link";
import { BookOpen, CheckCircle2, ClipboardList, Clock, Percent, Users } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/app/progress-bar";
import { StatusBadge, DemoBadge } from "@/components/app/status-badge";
import { CompletionBars, StatusDonut } from "@/components/app/admin-charts";
import { EmptyState } from "@/components/app/empty-state";
import { getAdminDashboard } from "@/lib/data/queries";
import { completionPercent } from "@/lib/progress";
import { fmtDate } from "@/lib/format";
import { requireRole } from "@/lib/auth";

export const metadata = { title: "Admin dashboard" };

export default async function AdminDashboard() {
  const profile = await requireRole("admin");
  const d = await getAdminDashboard();
  const overall = completionPercent(d.completed, d.totalAssignments);
  const withPending = d.progress.filter((t) => t.is_active && t.pending > 0).sort((a, b) => b.pending - a.pending).slice(0, 6);
  const bars = d.progress
    .filter((t) => t.is_active)
    .map((t) => ({ name: t.full_name, percent: t.completion_percent, done: t.completed, total: t.total_assigned }));

  return (
    <>
      <PageHeader title={`Welcome, ${profile.full_name.split(" ")[0]}`} description="Where teacher training stands today." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        <StatCard label="Teachers" value={d.totalTeachers} icon={Users} hint="Active and inactive" />
        <StatCard label="Training modules" value={d.totalModules} icon={BookOpen} hint="Active (archived not counted)" />
        <StatCard label="Module assignments" value={d.totalAssignments} icon={ClipboardList} />
        <StatCard label="Completed" value={d.completed} icon={CheckCircle2} tone="good" />
        <StatCard label="Pending" value={d.pending} icon={Clock} tone="warn" hint={d.overdue ? `${d.overdue} overdue` : "Not yet completed"} />
        <StatCard label="Overall completion" value={`${overall}%`} icon={Percent} hint="Completed ÷ assigned" tone="good" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle>Teacher training progress</CardTitle>
          </CardHeader>
          <CardContent>
            {bars.length ? <CompletionBars data={bars} /> : <EmptyState icon={Users} title="No teachers yet">Add a teacher to start tracking progress.</EmptyState>}
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>All assignments</CardTitle>
          </CardHeader>
          <CardContent>
            <StatusDonut completed={d.completed} pending={d.pending} />
            <p className="mt-3 text-center text-sm text-muted-foreground">
              {d.completed} completed · {d.pending} pending
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Teachers with pending training</CardTitle>
            <Link href="/admin/progress" className="text-sm text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {withPending.length === 0 && <p className="text-sm text-muted-foreground">Everyone is up to date.</p>}
            {withPending.map((t) => (
              <Link key={t.teacher_id} href={`/admin/teachers/${t.teacher_id}`} className="block rounded-lg p-2 -m-2 hover:bg-muted/60">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{t.full_name}</span>
                  <span className="text-muted-foreground">{t.pending} pending · {t.completion_percent}%</span>
                </div>
                <ProgressBar value={t.completion_percent} className="mt-2" label={`${t.full_name} completion`} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recently assigned</CardTitle>
            <Link href="/admin/assignments" className="text-sm text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {d.recentAssignments.length === 0 && <p className="text-sm text-muted-foreground">No assignments yet.</p>}
            {d.recentAssignments.map((a) => (
              <Link key={a.id} href={`/admin/assignments/${a.id}`} className="flex items-center justify-between gap-3 rounded-lg p-2 -m-2 text-sm hover:bg-muted/60">
                <div className="min-w-0">
                  <p className="truncate font-medium">{a.module?.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.teacher?.full_name} · {fmtDate(a.assigned_at)}</p>
                </div>
                <StatusBadge status={a.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6 shadow-sm">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recently created modules</CardTitle>
          <Link href="/admin/modules" className="text-sm text-primary hover:underline">Manage modules</Link>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {d.recentModules.length === 0 && <p className="text-sm text-muted-foreground">No modules yet.</p>}
          {d.recentModules.map((m) => (
            <Link key={m.id} href={`/admin/modules/${m.id}`} className="rounded-xl border p-3 hover:bg-muted/50">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{m.title}</p>
                {m.is_demo && <DemoBadge />}
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{m.description}</p>
              <p className="mt-2 text-xs text-muted-foreground">Created {fmtDate(m.created_at)}</p>
            </Link>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
