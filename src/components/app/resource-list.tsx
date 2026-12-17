import { ExternalLink, FileText, PlayCircle, Link2 } from "lucide-react";
import type { ModuleResource } from "@/lib/types";

const ICON = { video: PlayCircle, document: FileText, other: Link2 } as const;
const LABEL = { video: "Video", document: "Document", other: "Link" } as const;

export function ResourceList({ resources }: { resources: ModuleResource[] }) {
  if (!resources.length) return null;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {resources.map((r) => {
        const Icon = ICON[r.resource_type];
        let host = "";
        try {
          host = new URL(r.url).hostname.replace(/^www\./, "");
        } catch {}
        return (
          <li key={r.id}>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition hover:border-primary/50 hover:bg-secondary/40"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{r.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {LABEL[r.resource_type]} · {host}
                </span>
              </span>
              <ExternalLink className="size-4 text-muted-foreground group-hover:text-primary" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
