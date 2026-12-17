/**
 * Seeds demo data: 1 admin, 5 teachers, 10 demo modules, assignments in every status and
 * completion notes. Idempotent; pass --reset to wipe demo data first.
 *
 *   npm run seed            (SEED_ADMIN_EMAIL required; SEED_EMAIL_BASE optional)
 *   npm run seed -- --reset
 */
import { adminClient, need, plusAddress } from "./_env";
import { MODULES, TEACHERS } from "./seed-data";

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const dateOffset = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

async function ensureUser(supabase: ReturnType<typeof adminClient>, email: string, name: string, phone: string | null, role: "admin" | "teacher") {
  const { data: existing } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (existing) {
    await supabase.auth.admin.updateUserById(existing.id, { app_metadata: { role } });
    await supabase.from("profiles").update({ role, full_name: name, phone, is_active: true }).eq("id", existing.id);
    return existing.id as string;
  }
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: name, phone },
    app_metadata: { role },
  });
  if (error || !data.user) throw new Error(`Could not create ${email}: ${error?.message}`);
  return data.user.id;
}

async function main() {
  const supabase = adminClient();
  const adminEmail = need("SEED_ADMIN_EMAIL").toLowerCase();
  const base = process.env.SEED_EMAIL_BASE?.trim().toLowerCase();
  const teacherEmail = (tag: string) => (base ? plusAddress(base, tag) : `${tag}@nurche-demo.example`);

  if (process.argv.includes("--reset")) {
    console.log("Resetting demo data…");
    await supabase.from("module_assignments").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    await supabase.from("training_modules").delete().eq("is_demo", true);
    for (const t of TEACHERS) {
      const { data } = await supabase.from("profiles").select("id").eq("email", teacherEmail(t.tag)).maybeSingle();
      if (data) await supabase.auth.admin.deleteUser(data.id);
    }
  }

  const adminId = await ensureUser(supabase, adminEmail, "Nurche Admin", null, "admin");
  console.log(`Admin: ${adminEmail}`);

  const { count } = await supabase.from("training_modules").select("id", { count: "exact", head: true }).eq("is_demo", true);
  if (count) {
    console.log(`Demo modules already present (${count}). Use --reset to recreate. Nothing else changed.`);
    return;
  }

  // Modules (created oldest first so "recently created" looks natural).
  const moduleIds: Record<string, string> = {};
  for (const [i, m] of MODULES.entries()) {
    const { data, error } = await supabase
      .from("training_modules")
      .insert({
        title: m.title,
        description: m.description,
        content: m.content,
        is_demo: true,
        created_by: adminId,
        created_at: ago(40 - i),
      })
      .select("id")
      .single();
    if (error) throw error;
    moduleIds[m.key] = data.id;
    if (m.resources?.length) {
      const { error: rErr } = await supabase
        .from("module_resources")
        .insert(m.resources.map((r, pos) => ({ ...r, module_id: data.id, position: pos })));
      if (rErr) throw rErr;
    }
  }
  console.log(`Modules: ${MODULES.length}`);

  for (const t of TEACHERS) {
    const email = teacherEmail(t.tag);
    const teacherId = await ensureUser(supabase, email, t.name, t.phone, "teacher");
    for (const w of t.work) {
      const assignedAt = ago(w.assignedDaysAgo);
      const { data: a, error } = await supabase
        .from("module_assignments")
        .insert({
          teacher_id: teacherId,
          module_id: moduleIds[w.module],
          assigned_by: adminId,
          assigned_at: assignedAt,
          due_date: w.dueInDays === undefined ? null : dateOffset(w.dueInDays),
        })
        .select("id")
        .single();
      if (error) throw error;
      if (w.status === "in_progress") {
        await supabase.from("module_assignments").update({ status: "in_progress", started_at: ago(w.assignedDaysAgo - 1) }).eq("id", a.id);
      }
      if (w.status === "completed") {
        const completedAt = ago(w.completedDaysAgo ?? 1);
        // Note first: the database refuses Completed without one.
        const { error: nErr } = await supabase
          .from("completion_notes")
          .insert({ assignment_id: a.id, teacher_id: teacherId, note: w.note!, submitted_at: completedAt });
        if (nErr) throw nErr;
        const { error: uErr } = await supabase
          .from("module_assignments")
          .update({ status: "completed", started_at: assignedAt, completed_at: completedAt })
          .eq("id", a.id);
        if (uErr) throw uErr;
      }
    }
    console.log(`Teacher: ${t.name} <${email}> · ${t.work.length} assignment(s)`);
  }
  console.log("Seed complete.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
