"use server";

import { revalidatePath } from "next/cache";
import { DENIED, getRoleProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage } from "@/lib/errors";
import { assignSchema, fieldErrors, firstError } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

export async function assignModules(input: unknown): Promise<ActionResult<{ created: number; skipped: number }>> {
  const admin = await getRoleProfile("admin");
  if (!admin) return DENIED;
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  const { teacherIds, moduleIds, dueDate } = parsed.data;
  const supabase = await createClient();

  const [{ data: teachers }, { data: modules }] = await Promise.all([
    supabase.from("profiles").select("id").in("id", teacherIds).eq("role", "teacher").eq("is_active", true),
    supabase.from("training_modules").select("id").in("id", moduleIds).eq("status", "active"),
  ]);
  if ((teachers?.length ?? 0) !== teacherIds.length) {
    return { ok: false, error: "Some selected teachers are inactive or no longer exist." };
  }
  if ((modules?.length ?? 0) !== moduleIds.length) {
    return { ok: false, error: "Some selected modules are archived or no longer exist." };
  }

  const rows = teacherIds.flatMap((teacher_id) =>
    moduleIds.map((module_id) => ({
      teacher_id,
      module_id,
      assigned_by: admin.id,
      due_date: dueDate || null,
    })),
  );
  // The unique (teacher_id, module_id) constraint is the real guard against duplicates;
  // ignoreDuplicates skips existing pairs and returns only the rows that were created.
  const { data, error } = await supabase
    .from("module_assignments")
    .upsert(rows, { onConflict: "teacher_id,module_id", ignoreDuplicates: true })
    .select("id");
  if (error) return { ok: false, error: dbMessage(error, "Could not assign the modules.") };

  const created = data?.length ?? 0;
  const skipped = rows.length - created;
  revalidatePath("/admin", "layout");
  revalidatePath("/teacher", "layout");
  const message =
    created === 0
      ? `Nothing new to assign: all ${skipped} selected combination${skipped === 1 ? " is" : "s are"} already assigned.`
      : `${created} assignment${created === 1 ? "" : "s"} created${skipped ? `, ${skipped} skipped because they already existed` : ""}.`;
  return { ok: true, data: { created, skipped }, message };
}

export async function unassign(assignmentId: string): Promise<ActionResult> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("module_assignments")
    .delete()
    .eq("id", assignmentId)
    .neq("status", "completed")
    .select("id");
  if (error) return { ok: false, error: dbMessage(error, "Could not remove the assignment.") };
  if (!data?.length) return { ok: false, error: "Completed assignments are kept as a record and cannot be removed." };
  revalidatePath("/admin", "layout");
  revalidatePath("/teacher", "layout");
  return { ok: true, message: "Assignment removed." };
}
