"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, SelectControl, controlClass } from "@/components/app/fields";
import { saveModule } from "@/actions/modules";
import type { ResourceType } from "@/lib/types";

interface ResourceDraft {
  key: number;
  title: string;
  url: string;
  resource_type: ResourceType;
}

export function ModuleForm({
  module,
}: {
  module?: {
    id: string;
    title: string;
    description: string;
    content: string;
    resources: { title: string; url: string; resource_type: ResourceType }[];
  };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [nextKey, setNextKey] = useState(module?.resources.length ?? 0);
  const [resources, setResources] = useState<ResourceDraft[]>(
    (module?.resources ?? []).map((r, i) => ({ key: i, ...r })),
  );

  function update(key: number, patch: Partial<ResourceDraft>) {
    setResources((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      title: fd.get("title"),
      description: fd.get("description"),
      content: fd.get("content"),
      // Fully empty rows are ignored; half-filled rows are validated and reported.
      resources: resources
        .filter((r) => r.title.trim() || r.url.trim())
        .map(({ title, url, resource_type }) => ({ title, url, resource_type })),
    };
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await saveModule(module?.id ?? null, input);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.error);
        return;
      }
      toast.success(res.message ?? "Saved.");
      router.push(`/admin/modules/${(res.data as { id: string }).id}`);
      router.refresh();
    });
  }

  // Resource errors come back as "resources.<index>.<field>"; the index is into the filtered list.
  const filledKeys = resources.filter((r) => r.title.trim() || r.url.trim()).map((r) => r.key);
  const resErr = (key: number, field: string) => errors[`resources.${filledKeys.indexOf(key)}.${field}`];

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
        <Field label="Title" htmlFor="title" error={errors.title} required>
          <input id="title" name="title" defaultValue={module?.title} maxLength={160} className={controlClass} aria-invalid={!!errors.title} />
        </Field>
        <Field label="Description" htmlFor="description" error={errors.description} required hint="One or two sentences shown on the module card.">
          <textarea id="description" name="description" rows={2} defaultValue={module?.description} maxLength={600} className={controlClass} aria-invalid={!!errors.description} />
        </Field>
        <Field
          label="Training content"
          htmlFor="content"
          error={errors.content}
          required
          hint="Plain text works. For structure you can use ## headings, - bullet points and **bold**."
        >
          <textarea id="content" name="content" rows={16} defaultValue={module?.content} className={`${controlClass} font-mono text-[13px] leading-6`} aria-invalid={!!errors.content} />
        </Field>
      </div>

      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Resource links (optional)</h2>
            <p className="text-sm text-muted-foreground">YouTube or other videos, Google Drive documents, PDFs and other material.</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => {
              setResources((rs) => [...rs, { key: nextKey, title: "", url: "", resource_type: "video" }]);
              setNextKey((k) => k + 1);
            }}
          >
            <Plus /> Add link
          </Button>
        </div>
        {errors.resources && <p role="alert" className="mb-3 text-sm text-destructive">{errors.resources}</p>}
        <div className="space-y-4">
          {resources.map((r) => (
            <div key={r.key} className="grid gap-3 rounded-xl border bg-muted/30 p-3 sm:grid-cols-[1fr_1.4fr_9rem_auto] sm:items-start">
              <Field label="Title" htmlFor={`rt-${r.key}`} error={resErr(r.key, "title")}>
                <input id={`rt-${r.key}`} value={r.title} onChange={(e) => update(r.key, { title: e.target.value })} className={controlClass} placeholder="Welcome video" />
              </Field>
              <Field label="URL" htmlFor={`ru-${r.key}`} error={resErr(r.key, "url")}>
                <input id={`ru-${r.key}`} value={r.url} onChange={(e) => update(r.key, { url: e.target.value })} className={controlClass} placeholder="https://" inputMode="url" />
              </Field>
              <Field label="Type" htmlFor={`rk-${r.key}`}>
                <SelectControl id={`rk-${r.key}`} value={r.resource_type} onChange={(e) => update(r.key, { resource_type: e.target.value as ResourceType })}>
                  <option value="video">Video</option>
                  <option value="document">Document</option>
                  <option value="other">Other</option>
                </SelectControl>
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label="Remove link"
                className="sm:mt-6"
                onClick={() => setResources((rs) => rs.filter((x) => x.key !== r.key))}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          {resources.length === 0 && <p className="text-sm text-muted-foreground">No links added.</p>}
        </div>
      </div>

      {formError && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {module ? "Save changes" : "Create module"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}
