"use server";

import { revalidatePath } from "next/cache";
import { DENIED, getRoleProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbMessage } from "@/lib/errors";
import { fieldErrors, firstError, teacherSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

export async function createTeacher(input: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const parsed = teacherSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  const { full_name, email, phone, password } = parsed.data;

  // The account is created already confirmed. A password is optional: without one the teacher signs in by emailed code.
  const { data, error } = await createAdminClient().auth.admin.createUser({
    email,
    email_confirm: true,
    ...(password ? { password } : {}),
    user_metadata: { full_name, phone: phone || null },
    app_metadata: { role: "teacher" },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || /already/i.test(error?.message ?? "")) {
      return { ok: false, error: "A user with this email already exists.", fieldErrors: { email: "Already registered." } };
    }
    console.error("[teachers] createUser failed:", error?.message);
    return { ok: false, error: "Could not create the teacher. Please try again." };
  }
  revalidatePath("/admin", "layout");
  return {
    ok: true,
    data: { id: data.user.id },
    message: `${full_name} can now sign in with ${password ? "their password or " : ""}an emailed code.`,
  };
}

export async function updateTeacher(id: string, input: unknown): Promise<ActionResult> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const parsed = teacherSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error), fieldErrors: fieldErrors(parsed.error) };
  const { full_name, email, phone, password } = parsed.data;

  const supabase = await createClient();
  const { data: existing } = await supabase.from("profiles").select("email, role").eq("id", id).maybeSingle();
  if (!existing || existing.role !== "teacher") return { ok: false, error: "Teacher not found." };

  if (existing.email.toLowerCase() !== email) {
    const { error } = await createAdminClient().auth.admin.updateUserById(id, { email, email_confirm: true });
    if (error) {
      if (error.code === "email_exists" || /already/i.test(error.message)) {
        return { ok: false, error: "Another user already has this email.", fieldErrors: { email: "Already registered." } };
      }
      return { ok: false, error: "Could not update the email address." };
    }
  }
  if (password) {
    const { error: pwError } = await createAdminClient().auth.admin.updateUserById(id, { password });
    if (pwError) return { ok: false, error: "Could not set the password." };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ full_name, email, phone: phone || null })
    .eq("id", id);
  if (error) return { ok: false, error: dbMessage(error, "Could not save the teacher.") };
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Teacher updated." };
}

export async function setTeacherActive(id: string, active: boolean): Promise<ActionResult> {
  if (!(await getRoleProfile("admin"))) return DENIED;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ is_active: active })
    .eq("id", id)
    .eq("role", "teacher")
    .select("full_name");
  if (error) return { ok: false, error: dbMessage(error, "Could not update the teacher.") };
  if (!data?.length) return { ok: false, error: "Teacher not found." };
  revalidatePath("/admin", "layout");
  return { ok: true, message: active ? `${data[0].full_name} is active again.` : `${data[0].full_name} is deactivated and can no longer sign in.` };
}
