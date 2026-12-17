"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/app/fields";
import { assignModules } from "@/actions/assignments";

interface Option {
  id: string;
  label: string;
  sub?: string;
}

function Picker({
  title,
  items,
  selected,
  onToggle,
  onAll,
  error,
}: {
  title: string;
  items: Option[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onAll: (ids: string[], on: boolean) => void;
  error?: string;
}) {
  const [q, setQ] = useState("");
  const shown = useMemo(
    () => items.filter((i) => `${i.label} ${i.sub ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [items, q],
  );
  const allOn = shown.length > 0 && shown.every((i) => selected.has(i.id));
  return (
    <fieldset className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm">
      <legend className="px-1 text-sm font-semibold">
        {title} <span className="font-normal text-muted-foreground">({selected.size} selected)</span>
      </legend>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label={`Search ${title}`} className={`${controlClass} h-9 pl-9`} />
      </div>
      <label className="flex items-center gap-2 border-b px-1 pb-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={allOn} onChange={() => onAll(shown.map((i) => i.id), !allOn)} className="size-4 accent-[#2F7D46]" />
        Select all shown
      </label>
      <ul className="max-h-64 divide-y overflow-y-auto">
        {shown.map((i) => (
          <li key={i.id}>
            <label className="flex cursor-pointer items-start gap-2 px-1 py-2 text-sm hover:bg-muted/50">
              <input type="checkbox" checked={selected.has(i.id)} onChange={() => onToggle(i.id)} className="mt-0.5 size-4 accent-[#2F7D46]" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{i.label}</span>
                {i.sub && <span className="block truncate text-xs text-muted-foreground">{i.sub}</span>}
              </span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="px-1 py-3 text-sm text-muted-foreground">Nothing found.</li>}
      </ul>
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}

export function AssignForm({
  teachers,
  modules,
  preTeacher,
  preModule,
}: {
  teachers: Option[];
  modules: Option[];
  preTeacher?: string;
  preModule?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [t, setT] = useState(new Set(preTeacher ? [preTeacher] : []));
  const [m, setM] = useState(new Set(preModule ? [preModule] : []));
  const [due, setDue] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void) => (id: string) => {
    const n = new Set(set);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setter(n);
  };
  const all = (set: Set<string>, setter: (s: Set<string>) => void) => (ids: string[], on: boolean) => {
    const n = new Set(set);
    ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
    setter(n);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await assignModules({ teacherIds: [...t], moduleIds: [...m], dueDate: due });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.error);
        return;
      }
      toast.success(res.message);
      setT(new Set());
      setM(new Set());
      setDue("");
      router.replace("/admin/assignments");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mb-8 space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Picker title="Teachers" items={teachers} selected={t} onToggle={toggle(t, setT)} onAll={all(t, setT)} error={errors.teacherIds} />
        <Picker title="Modules" items={modules} selected={m} onToggle={toggle(m, setM)} onAll={all(m, setM)} error={errors.moduleIds} />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <label htmlFor="due" className="text-sm font-medium">Due date <span className="font-normal text-muted-foreground">(optional)</span></label>
          <input id="due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${controlClass} h-9 sm:w-48`} />
        </div>
        <Button type="submit" size="lg" disabled={pending || t.size === 0 || m.size === 0}>
          {pending && <Loader2 className="animate-spin" />}
          Assign {m.size > 0 && t.size > 0 ? `${m.size} module${m.size === 1 ? "" : "s"} to ${t.size} teacher${t.size === 1 ? "" : "s"}` : "modules"}
        </Button>
      </div>
      {formError && !errors.teacherIds && !errors.moduleIds && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>
      )}
      <p className="text-xs text-muted-foreground">A teacher can only hold one assignment per module. Existing pairs are skipped and reported, never duplicated.</p>
    </form>
  );
}
