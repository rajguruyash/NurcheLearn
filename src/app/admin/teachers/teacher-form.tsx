"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/app/fields";
import { createTeacher, updateTeacher } from "@/actions/teachers";

export function TeacherForm({
  teacher,
}: {
  teacher?: { id: string; full_name: string; email: string; phone: string | null };
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const passwordRef = useRef<HTMLInputElement>(null);

  /** 12 random characters, no look-alikes (0/O, 1/l/I), easy to read out or paste into a message. */
  function generatePassword() {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    if (passwordRef.current) passwordRef.current.value = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      full_name: fd.get("full_name"),
      email: fd.get("email"),
      phone: fd.get("phone") ?? "",
      password: fd.get("password") ?? "",
    };
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = teacher ? await updateTeacher(teacher.id, input) : await createTeacher(input);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.error);
        return;
      }
      toast.success(res.message ?? "Saved.");
      router.push(teacher ? `/admin/teachers/${teacher.id}` : `/admin/teachers/${(res.data as { id: string }).id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-xl space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
      <Field label="Full name" htmlFor="full_name" error={errors.full_name} required>
        <input id="full_name" name="full_name" defaultValue={teacher?.full_name} className={controlClass} aria-invalid={!!errors.full_name} />
      </Field>
      <Field
        label="Email"
        htmlFor="email"
        error={errors.email}
        required
        hint="The teacher can always sign in with a one-time code sent to this address."
      >
        <input id="email" name="email" type="email" defaultValue={teacher?.email} className={controlClass} aria-invalid={!!errors.email} />
      </Field>
      <Field
        label={teacher ? "New password (optional)" : "Password (optional)"}
        htmlFor="password"
        error={errors.password}
        hint={teacher ? "Leave empty to keep the current password. Share a new one with the teacher yourself." : "At least 8 characters. Leave empty if they will only use emailed codes."}
      >
        <div className="flex gap-2">
          <input id="password" name="password" ref={passwordRef} type="text" autoComplete="off" className={controlClass} aria-invalid={!!errors.password} />
          <Button type="button" variant="outline" className="h-10 shrink-0" onClick={generatePassword}>Generate</Button>
        </div>
      </Field>
      <Field label="Phone (optional)" htmlFor="phone" error={errors.phone}>
        <input id="phone" name="phone" type="tel" defaultValue={teacher?.phone ?? ""} className={controlClass} aria-invalid={!!errors.phone} />
      </Field>
      {formError && !Object.keys(errors).length && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {teacher ? "Save changes" : "Add teacher"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => router.back()}>Cancel</Button>
      </div>
    </form>
  );
}
