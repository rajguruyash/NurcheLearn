"use server";

import { revalidatePath } from "next/cache";
import { DENIED, getRoleProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage } from "@/lib/errors";
import { completionSchema, firstError } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

/**
 * Marks a module completed. The note is validated here for fast feedback, but the real
 * enforcement is the complete_assignment() database function: it stores the note and flips
 * the status in one transaction, and a trigger refuses Completed without a note.
 */
export async function completeAssignment(assignmentId: string, note: string): Promise<ActionResult> {
  if (!(await getRoleProfile("teacher"))) return DENIED;
  const parsed = completionSchema.safeParse({ assignmentId, note });
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: { note: firstError(parsed.error) } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_assignment", {
    p_assignment_id: parsed.data.assignmentId,
    p_note: parsed.data.note,
  });
  if (error) return { ok: false, error: dbMessage(error, "Could not complete the module. Please try again.") };
  revalidatePath("/teacher", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Module completed. Your note has been saved." };
}
