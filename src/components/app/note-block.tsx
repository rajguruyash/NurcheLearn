import { MessageSquareText } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import type { CompletionNote } from "@/lib/types";

export function NoteBlock({ note }: { note: CompletionNote }) {
  return (
    <figure className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
      <figcaption className="mb-2 flex items-center gap-2 text-xs font-medium text-emerald-800">
        <MessageSquareText className="size-4" />
        Completion note · submitted {fmtDateTime(note.submitted_at)}
      </figcaption>
      <blockquote className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{note.note}</blockquote>
    </figure>
  );
}
