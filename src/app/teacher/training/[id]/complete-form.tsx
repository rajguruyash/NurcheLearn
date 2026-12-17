"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/app/fields";
import { completeAssignment } from "@/actions/completion";

export function CompleteForm({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await completeAssignment(assignmentId, note);
      if (!res.ok) return setError(res.fieldErrors?.note ?? res.error);
      toast.success(res.message);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <div className="rounded-2xl border bg-card p-5 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-4">
        <div>
          <p className="font-medium">Finished reading?</p>
          <p className="text-sm text-muted-foreground">You will add a short completion note before the module is marked done.</p>
        </div>
        <Button size="lg" className="mt-3 h-10 sm:mt-0" onClick={() => setOpen(true)}>
          <CheckCircle2 /> Mark as completed
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-primary/30 bg-card p-5 shadow-sm">
      <h2 className="font-semibold">Completion note</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">
        Required. In a few sentences: what did you take from this module, and how will you use it in a live class?
      </p>
      <Field label="Your note" htmlFor="note" error={error ?? undefined} required>
        <textarea
          id="note"
          rows={6}
          value={note}
          maxLength={5000}
          autoFocus
          onChange={(e) => setNote(e.target.value)}
          className={controlClass}
          aria-invalid={!!error}
          placeholder="What I learned, and one thing I will try in my first class…"
        />
      </Field>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" className="h-10" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Submit and complete
        </Button>
        <Button type="button" variant="outline" size="lg" className="h-10" disabled={pending} onClick={() => { setOpen(false); setError(null); }}>
          Cancel
        </Button>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{note.length} / 5000</span>
      </div>
    </form>
  );
}
