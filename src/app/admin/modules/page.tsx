import Link from "next/link";
import { BookOpen, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { FilterBar } from "@/components/app/filter-bar";
import { EmptyState } from "@/components/app/empty-state";
import { DemoBadge, Pill } from "@/components/app/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { listModules } from "@/lib/data/queries";
import { fmtDate, param } from "@/lib/format";

export const metadata = { title: "Training modules" };

export default async function ModulesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const q = param(sp.q).trim().toLowerCase();
  const status = param(sp.status) || "active";
  let rows = await listModules();
  if (status !== "all") rows = rows.filter((m) => m.status === status);
  if (q) rows = rows.filter((m) => `${m.title} ${m.description}`.toLowerCase().includes(q));

  return (
    <>
      <PageHeader
        title="Training modules"
        description="Create, edit and archive the modules teachers study before live classes."
        actions={
          <Link href="/admin/modules/new" className={buttonVariants({ size: "lg" })}>
            <Plus /> New module
          </Link>
        }
      />
      <FilterBar
        action="/admin/modules"
        q={param(sp.q)}
        placeholder="Search modules"
        selects={[{ name: "status", label: "Status", value: status, options: [{ value: "active", label: "Active" }, { value: "archived", label: "Archived" }, { value: "all", label: "All" }] }]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={BookOpen} title="No modules found">Create the first module, or change the filters.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((m) => (
            <Link key={m.id} href={`/admin/modules/${m.id}`} className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition hover:border-primary/50 hover:shadow">
              <div className="flex flex-wrap items-center gap-2">
                {m.status === "archived" && <Pill className="bg-slate-100 text-slate-600 ring-slate-200">Archived</Pill>}
                {m.is_demo && <DemoBadge />}
              </div>
              <h3 className="mt-2 font-semibold leading-snug">{m.title}</h3>
              <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted-foreground">{m.description}</p>
              <p className="mt-4 text-xs text-muted-foreground">
                {m.assignment_count} assignment{m.assignment_count === 1 ? "" : "s"} · created {fmtDate(m.created_at)}
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
