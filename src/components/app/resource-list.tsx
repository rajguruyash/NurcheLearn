import { ExternalLink, FileText, PlayCircle, Link2, ImageIcon } from "lucide-react";
import { formatBytes } from "@/lib/module-files";
import type { ModuleResource } from "@/lib/types";

const ICON = { video: PlayCircle, document: FileText, other: Link2, image: ImageIcon } as const;
const LABEL = { video: "Video", document: "Document", other: "Link", image: "Image" } as const;

/** Uploaded images are shown in the page; everything else is a list of links and downloads. */
export function ResourceList({ resources }: { resources: ModuleResource[] }) {
  if (!resources.length) return null;
  const images = resources.filter((r) => r.resource_type === "image" && r.href);
  const others = resources.filter((r) => !(r.resource_type === "image" && r.href));
  return (
    <div className="space-y-4">
      {images.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {images.map((r) => (
            <figure key={r.id} className="overflow-hidden rounded-xl border bg-card">
              <a href={r.href!} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- a signed Storage address, not a static asset */}
                <img src={r.href!} alt={r.title} loading="lazy" className="max-h-80 w-full bg-muted object-contain" />
              </a>
              <figcaption className="px-3 py-2 text-xs text-muted-foreground">{r.title}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {others.map((r) => {
            const Icon = ICON[r.resource_type];
            let detail = r.storage_path ? formatBytes(r.size_bytes) : "";
            if (!r.storage_path && r.url) {
              try {
                detail = new URL(r.url).hostname.replace(/^www\./, "");
              } catch {}
            }
            const inner = (
              <>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {LABEL[r.resource_type]}
                    {detail && ` · ${detail}`}
                  </span>
                </span>
                {r.href && <ExternalLink className="size-4 text-muted-foreground group-hover:text-primary" />}
              </>
            );
            return (
              <li key={r.id}>
                {r.href ? (
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition hover:border-primary/50 hover:bg-secondary/40"
                  >
                    {inner}
                  </a>
                ) : (
                  <div className="flex items-center gap-3 rounded-xl border bg-card p-3 opacity-60" title="This file is not available right now">
                    {inner}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
