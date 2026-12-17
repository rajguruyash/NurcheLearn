"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, ImageIcon, Loader2, Plus, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, SelectControl, controlClass } from "@/components/app/fields";
import { saveModule } from "@/actions/modules";
import { ACCEPT, checkFile, formatBytes } from "@/lib/module-files";
import type { ResourceType } from "@/lib/types";

interface ResourceDraft {
  key: number;
  title: string;
  url: string;
  resource_type: ResourceType;
  /** Set for an uploaded file (then `url` is empty). */
  file?: { storage_path: string; mime_type: string | null; size_bytes: number | null };
}

export function ModuleForm({
  module,
}: {
  module?: {
    id: string;
    title: string;
    description: string;
    content: string;
    assignment_text: string | null;
    resources: { title: string; url: string | null; storage_path: string | null; mime_type: string | null; size_bytes: number | null; resource_type: ResourceType }[];
  };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [nextKey, setNextKey] = useState(module?.resources.length ?? 0);
  const [resources, setResources] = useState<ResourceDraft[]>(
    (module?.resources ?? []).map((r, i) => ({
      key: i,
      title: r.title,
      url: r.url ?? "",
      resource_type: r.resource_type,
      file: r.storage_path ? { storage_path: r.storage_path, mime_type: r.mime_type, size_bytes: r.size_bytes } : undefined,
    })),
  );

  const [uploading, setUploading] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const keyCounter = useRef(module?.resources.length ?? 0);

  /** Sends each file to the server one by one; each becomes a row you can rename or remove. */
  async function upload(files: FileList | File[]) {
    setUploadError(null);
    for (const file of Array.from(files)) {
      const problem = checkFile(file.name, file.size);
      if (problem) {
        setUploadError(`${file.name}: ${problem}`);
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.set("file", file);
        const res = await fetch("/api/modules/upload", { method: "POST", body });
        const out = await res.json().catch(() => ({ ok: false, error: "The upload failed." }));
        if (!out.ok) {
          setUploadError(`${file.name}: ${out.error}`);
          continue;
        }
        const key = 1000 + keyCounter.current++;
        setResources((rs) => [
          ...rs,
          {
            key,
            title: file.name.replace(/\.[^.]+$/, ""),
            url: "",
            resource_type: out.kind === "image" ? "image" : "document",
            file: { storage_path: out.storage_path, mime_type: out.mime_type, size_bytes: out.size_bytes },
          },
        ]);
      } catch {
        setUploadError(`${file.name}: the upload failed. Check your connection and try again.`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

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
      assignment: fd.get("assignment") ?? "",
      // Fully empty rows are ignored; half-filled rows are validated and reported.
      resources: resources
        .filter((r) => r.file || r.title.trim() || r.url.trim())
        .map(({ title, url, resource_type, file }) =>
          file ? { title, resource_type, ...file } : { title, url, resource_type },
        ),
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
  const filledKeys = resources.filter((r) => r.file || r.title.trim() || r.url.trim()).map((r) => r.key);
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
        <Field
          label="Assignment (optional)"
          htmlFor="assignment"
          error={errors.assignment}
          hint="Instructions, questions and links for the teacher, for example: ## Questions, then a numbered list. Teachers write their answers in the completion note."
        >
          <textarea id="assignment" name="assignment" rows={8} defaultValue={module?.assignment_text ?? ""} className={`${controlClass} font-mono text-[13px] leading-6`} aria-invalid={!!errors.assignment} placeholder={"## Your task\n1. What is one example of an AI agent you have seen?\n2. Which of Perceive, Reason, Act or Learn is hardest for a computer? Why?\n\nRead more: [Stanford CS221](https://www.youtube.com/watch?v=yaLEGZuIIgE)"} />
        </Field>
      </div>

      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="font-semibold">Images and documents (optional)</h2>
        <p className="mb-4 text-sm text-muted-foreground">Images show inside the module. Documents open or download. Up to 10 MB each.</p>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
          }}
          onClick={() => picker.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && picker.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${dragging ? "border-primary bg-secondary/60" : "border-border hover:border-primary/50 hover:bg-secondary/30"}`}
        >
          {uploading > 0 ? <Loader2 className="size-6 animate-spin text-primary" /> : <UploadCloud className="size-6 text-primary" />}
          <p className="text-sm font-medium">{uploading > 0 ? "Uploading…" : "Drag and drop files here, or click to choose"}</p>
          <p className="text-xs text-muted-foreground">png, jpg, gif, webp, pdf, doc, docx, ppt, pptx, xls, xlsx, csv, txt</p>
          <input
            ref={picker}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        {uploadError && <p role="alert" className="mt-3 text-sm text-destructive">{uploadError}</p>}
        <div className="mt-4 space-y-2">
          {resources.filter((r) => r.file).map((r) => (
            <div key={r.key} className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
              {r.resource_type === "image" ? <ImageIcon className="size-5 shrink-0 text-primary" /> : <FileText className="size-5 shrink-0 text-primary" />}
              <input
                aria-label="File title"
                value={r.title}
                onChange={(e) => update(r.key, { title: e.target.value })}
                className={`${controlClass} flex-1`}
              />
              <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(r.file!.size_bytes)}</span>
              {resErr(r.key, "title") && <span className="text-xs text-destructive">{resErr(r.key, "title")}</span>}
              <Button type="button" variant="ghost" size="icon-lg" aria-label="Remove file" onClick={() => setResources((rs) => rs.filter((x) => x.key !== r.key))}>
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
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
          {resources.filter((r) => !r.file).map((r) => (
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
          {resources.filter((r) => !r.file).length === 0 && <p className="text-sm text-muted-foreground">No links added.</p>}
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
