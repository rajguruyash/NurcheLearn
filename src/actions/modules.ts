"use server";

import { revalidatePath } from "next/cache";
import { DENIED, getRoleProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage } from "@/lib/errors";
import { fieldErrors, firstError, moduleSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

/** Creates (no id) or updates (id) a module and replaces its resource links atomically. */
export async function saveModule(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  const m = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_module", {
    p_id: id,
    p_title: m.title,
    p_description: m.description,
    p_content: m.content,
    p_resources: m.resources,
    p_assignment: m.assignment ?? null,
  });
  if (error || !data) return { ok: false, error: dbMessage(error, "Could not save the module.") };
  revalidatePath("/admin", "layout");
  revalidatePath("/teacher", "layout");
  return { ok: true, data: { id: data as string }, message: id ? "Module updated." : "Module created." };
}

export async function setModuleStatus(id: string, status: "active" | "archived"): Promise<ActionResult> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const supabase = await createClient();
  const { data, error } = await supabase.from("training_modules").update({ status }).eq("id", id).select("id");
  if (error) return { ok: false, error: dbMessage(error, "Could not update the module.") };
  if (!data?.length) return { ok: false, error: "Module not found." };
  revalidatePath("/admin", "layout");
  return { ok: true, message: status === "archived" ? "Module archived. Existing assignments are kept." : "Module restored." };
}

export async function deleteModule(id: string): Promise<ActionResult> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const supabase = await createClient();
  const { error } = await supabase.from("training_modules").delete().eq("id", id);
  if (error?.code === "23001" || error?.code === "23503") {
    return { ok: false, error: "This module has assignments, so it cannot be deleted. Archive it instead." };
  }
  if (error) return { ok: false, error: dbMessage(error, "Could not delete the module.") };
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Module deleted." };
}
