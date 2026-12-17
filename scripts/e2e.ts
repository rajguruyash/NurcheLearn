/**
 * End-to-end check of the database, auth and Row Level Security against a REAL Supabase project.
 * It signs in as real users using one-time codes (the codes are generated with the admin API so
 * no inbox is needed), then walks the main workflow and every security rule from the brief.
 * It creates its own throwaway admin, teachers and module and removes them at the end.
 *
 *   npm run test:e2e
 */
import { randomUUID } from "node:crypto";
import { adminClient, anonClient } from "./_env";
import { ASSIGNMENT_SELECT, MODULE_DETAIL_SELECT, MODULE_LIST_SELECT, normaliseAssignments } from "../src/lib/data/selects";

const service = adminClient();
const tag = randomUUID().slice(0, 8);
const results: { name: string; ok: boolean; detail?: string }[] = [];

function check(name: string, ok: boolean, detail?: string) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  -> ${detail}` : ""}`);
}

async function createUser(role: "admin" | "teacher", label: string) {
  const email = `e2e-${tag}-${label}@nurche-e2e.example`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: `E2E ${label}` },
    app_metadata: { role },
  });
  if (error || !data.user) throw new Error(error?.message);
  return { id: data.user.id, email };
}

/** Real OTP sign-in: the code comes from the admin API instead of an inbox. */
async function signIn(email: string) {
  const { data: link, error } = await service.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link.properties?.email_otp) throw new Error(`no otp for ${email}: ${error?.message}`);
  const client = anonClient();
  const { data, error: vErr } = await client.auth.verifyOtp({ email, token: link.properties.email_otp, type: "email" });
  if (vErr || !data.session) throw new Error(`verifyOtp failed: ${vErr?.message}`);
  return client;
}

async function main() {
  const adminU = await createUser("admin", "admin");
  const t1 = await createUser("teacher", "t1");
  const t2 = await createUser("teacher", "t2");
  const t3 = await createUser("teacher", "t3-empty");

  try {
    // ---- profiles / roles
    const { data: prof } = await service.from("profiles").select("id, role").in("id", [adminU.id, t1.id]);
    check("profile rows created by trigger with correct roles", prof?.find((p) => p.id === adminU.id)?.role === "admin" && prof?.find((p) => p.id === t1.id)?.role === "teacher");

    // self-signup cannot become admin (role is read only from app_metadata)
    const sneaky = anonClient();
    const sneakyEmail = `e2e-${tag}-sneaky@nurche-e2e.example`;
    const { data: su } = await service.auth.admin.createUser({ email: sneakyEmail, email_confirm: true, user_metadata: { role: "admin", full_name: "Sneaky" } });
    const { data: sneakyProfile } = await service.from("profiles").select("role").eq("id", su.user!.id).single();
    check("user_metadata.role = admin does NOT create an admin", sneakyProfile?.role === "teacher");
    await service.auth.admin.deleteUser(su.user!.id);
    void sneaky;

    const admin = await signIn(adminU.email);
    const teacher1 = await signIn(t1.email);
    const teacher2 = await signIn(t2.email);
    check("OTP sign-in works for admin and teachers", true);

    // ---- admin creates a module with resources
    const { data: modId, error: modErr } = await admin.rpc("save_module", {
      p_id: null,
      p_title: `E2E Module ${tag}`,
      p_description: "Created by the e2e script",
      p_content: "## Heading\nSome training content.",
      p_resources: [
        { title: "Video", url: "https://www.youtube.com/watch?v=abc", resource_type: "video" },
        { title: "Doc", url: "https://drive.google.com/file/d/xyz/view", resource_type: "document" },
      ],
    });
    check("admin can create a module with resource links", !modErr && !!modId, modErr?.message);
    const moduleId = modId as string;
    const { data: res } = await admin.from("module_resources").select("id").eq("module_id", moduleId);
    check("both resources stored", res?.length === 2);

    const bad = await admin.rpc("save_module", { p_id: null, p_title: "x", p_description: "y", p_content: "z", p_resources: [{ title: "Bad", url: "javascript:alert(1)", resource_type: "other" }] });
    check("database rejects a non-http resource link", !!bad.error);
    const { count: leaked } = await service.from("training_modules").select("id", { count: "exact", head: true }).eq("title", "x");
    check("rejected module save leaves nothing behind (atomic)", (leaked ?? 0) === 0);

    const teacherSave = await teacher1.rpc("save_module", { p_id: null, p_title: "hack", p_description: "hack", p_content: "hack", p_resources: [] });
    check("teacher cannot create modules", !!teacherSave.error);

    // second module, assigned to nobody
    const { data: mod2 } = await admin.rpc("save_module", { p_id: null, p_title: `E2E Hidden ${tag}`, p_description: "d", p_content: "c", p_resources: [] });

    // ---- assignment
    const ins = await admin.from("module_assignments").insert({ teacher_id: t1.id, module_id: moduleId, assigned_by: adminU.id }).select("id").single();
    check("admin can assign a module", !ins.error, ins.error?.message);
    const assignmentId = ins.data!.id as string;
    const dup = await admin.from("module_assignments").insert({ teacher_id: t1.id, module_id: moduleId });
    check("duplicate assignment is rejected (unique constraint)", dup.error?.code === "23505", dup.error?.code);
    const up = await admin.from("module_assignments").upsert([{ teacher_id: t1.id, module_id: moduleId }], { onConflict: "teacher_id,module_id", ignoreDuplicates: true }).select("id");
    check("bulk upsert skips existing pairs", !up.error && up.data?.length === 0);
    const other = await admin.from("module_assignments").insert({ teacher_id: t2.id, module_id: moduleId, assigned_by: adminU.id }).select("id").single();
    check("same module can be assigned to another teacher", !other.error);

    // assignment safety
    await service.from("training_modules").update({ status: "archived" }).eq("id", mod2 as string);
    const arch = await admin.from("module_assignments").insert({ teacher_id: t1.id, module_id: mod2 as string });
    check("archived module cannot be assigned", !!arch.error);
    await service.from("training_modules").update({ status: "active" }).eq("id", mod2 as string);
    const toAdmin = await admin.from("module_assignments").insert({ teacher_id: adminU.id, module_id: moduleId });
    check("modules cannot be assigned to an admin", !!toAdmin.error);

    // ---- teacher isolation
    const { data: mine } = await teacher1.from("module_assignments").select("id, teacher_id");
    check("teacher sees only their own assignments", mine?.length === 1 && mine[0].teacher_id === t1.id);
    const { data: modsT1 } = await teacher1.from("training_modules").select("id");
    check("teacher sees only modules assigned to them", modsT1?.length === 1 && modsT1[0].id === moduleId);
    const { data: hidden } = await teacher1.from("training_modules").select("id").eq("id", mod2 as string);
    check("teacher cannot read an unassigned module", hidden?.length === 0);
    const { data: res1 } = await teacher1.from("module_resources").select("id");
    check("teacher sees resources of their module only", res1?.length === 2);
    const { data: profs } = await teacher1.from("profiles").select("id");
    check("teacher can read only their own profile", profs?.length === 1 && profs[0].id === t1.id);
    const { data: prog } = await teacher1.from("teacher_progress").select("teacher_id");
    check("teacher_progress view respects RLS for teachers", prog?.length === 1);

    const roleHack = await teacher1.from("profiles").update({ role: "admin" }).eq("id", t1.id).select("id");
    const { data: after } = await service.from("profiles").select("role").eq("id", t1.id).single();
    check("teacher cannot change their own role", (!roleHack.data || roleHack.data.length === 0) && after?.role === "teacher");
    const hackAssign = await teacher1.from("module_assignments").insert({ teacher_id: t1.id, module_id: mod2 as string });
    check("teacher cannot assign themselves a module", !!hackAssign.error);
    const hackStatus = await teacher1.from("module_assignments").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", assignmentId).select("id");
    check("teacher cannot set Completed directly", !hackStatus.data?.length);
    const hackNote = await teacher1.from("completion_notes").insert({ assignment_id: assignmentId, teacher_id: t1.id, note: "sneaky" });
    check("teacher cannot insert a note directly", !!hackNote.error);

    // ---- start + completion workflow
    const { data: started, error: sErr } = await teacher1.rpc("start_assignment", { p_assignment_id: assignmentId });
    check("opening a module moves it to In progress", !sErr && (started as { status: string }).status === "in_progress", sErr?.message);
    const startOther = await teacher2.rpc("start_assignment", { p_assignment_id: assignmentId });
    check("teacher cannot start someone else's assignment", !!startOther.error);

    for (const [label, note] of [["empty", ""], ["whitespace-only", "   \n\t  "]] as const) {
      const r = await teacher1.rpc("complete_assignment", { p_assignment_id: assignmentId, p_note: note });
      check(`completion with ${label} note is rejected`, !!r.error, r.error?.message);
    }
    const { data: still } = await service.from("module_assignments").select("status, completed_at").eq("id", assignmentId).single();
    check("assignment stays In progress after rejected attempts", still?.status === "in_progress" && still.completed_at === null);

    const adminForce = await service.from("module_assignments").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", assignmentId);
    check("even a privileged write cannot complete without a note (trigger)", !!adminForce.error, adminForce.error?.message);
    const adminForce2 = await admin.from("module_assignments").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", assignmentId);
    check("an admin cannot complete an assignment without a note", !!adminForce2.error);

    const wrong = await teacher2.rpc("complete_assignment", { p_assignment_id: assignmentId, p_note: "Not my module" });
    check("teacher cannot complete a module assigned to someone else", !!wrong.error);
    const unassignedT3 = await (await signIn(t3.email)).rpc("complete_assignment", { p_assignment_id: assignmentId, p_note: "No assignment at all" });
    check("teacher with no assignment cannot submit a note", !!unassignedT3.error);

    const done = await teacher1.rpc("complete_assignment", { p_assignment_id: assignmentId, p_note: "  I learned to ask open questions.  " });
    check("completion with a valid note succeeds", !done.error, done.error?.message);
    const { data: fin } = await service.from("module_assignments").select("status, completed_at").eq("id", assignmentId).single();
    check("status is Completed with a completion timestamp", fin?.status === "completed" && !!fin.completed_at);
    const { data: noteRow } = await service.from("completion_notes").select("note, teacher_id, assignment_id, submitted_at").eq("assignment_id", assignmentId).single();
    check("note is stored (trimmed) with teacher, assignment and timestamp", noteRow?.note === "I learned to ask open questions." && noteRow.teacher_id === t1.id && !!noteRow.submitted_at);
    const again = await teacher1.rpc("complete_assignment", { p_assignment_id: assignmentId, p_note: "Twice" });
    check("a completed module cannot be completed twice", !!again.error);
    const edit = await service.from("completion_notes").update({ note: "edited" }).eq("assignment_id", assignmentId);
    check("completion notes cannot be edited", !!edit.error);
    const reopen = await service.from("module_assignments").update({ status: "pending", completed_at: null }).eq("id", assignmentId);
    check("a completed assignment cannot be reopened", !!reopen.error);

    // ---- who can read the note
    const { data: myNote } = await teacher1.from("completion_notes").select("note");
    check("teacher can read their own note", myNote?.length === 1);
    const { data: theirNote } = await teacher2.from("completion_notes").select("note");
    check("another teacher cannot read it", theirNote?.length === 0);
    const { data: adminNotes } = await admin.from("completion_notes").select("note").eq("assignment_id", assignmentId);
    check("admin can read the note", adminNotes?.length === 1);
    const delDone = await admin.from("module_assignments").delete().eq("id", assignmentId).select("id");
    check("completed assignments cannot be removed by admin", !delDone.data?.length);

    // ---- progress
    const { data: p } = await admin.from("teacher_progress").select("*").in("teacher_id", [t1.id, t2.id, t3.id]);
    const p1 = p?.find((r) => r.teacher_id === t1.id);
    const p2 = p?.find((r) => r.teacher_id === t2.id);
    const p3 = p?.find((r) => r.teacher_id === t3.id);
    check("progress: completed teacher is 1/1 = 100%", p1?.total_assigned === 1 && p1.completed === 1 && p1.pending === 0 && p1.completion_percent === 100);
    check("progress: untouched teacher is 0/1 = 0%", p2?.total_assigned === 1 && p2.completed === 0 && p2.pending === 1 && p2.completion_percent === 0);
    check("progress: teacher with nothing assigned shows 0% (no division error)", p3?.total_assigned === 0 && p3.completion_percent === 0);
    await admin.from("module_assignments").insert({ teacher_id: t1.id, module_id: mod2 as string, assigned_by: adminU.id });
    const { data: p1b } = await admin.from("teacher_progress").select("*").eq("teacher_id", t1.id).single();
    check("progress: 1 of 2 completed = 50%", p1b?.total_assigned === 2 && p1b.completed === 1 && p1b.pending === 1 && p1b.completion_percent === 50);

    // ---- the app's own query strings (src/lib/data/selects.ts), run against the real API
    const listRes = await admin.from("module_assignments").select(ASSIGNMENT_SELECT).order("assigned_at", { ascending: false });
    check("app query: assignments with teacher, module and note embeds are accepted", !listRes.error, listRes.error?.message);
    const listed = normaliseAssignments(listRes.data);
    const done1 = listed.find((r) => r.id === assignmentId);
    check("app query: embeds resolve to teacher, module and note", done1?.teacher?.email === t1.email && done1?.module?.title === `E2E Module ${tag}` && done1?.note?.note === "I learned to ask open questions.");
    const open1 = listed.find((r) => r.teacher_id === t1.id && r.module_id === (mod2 as string));
    check("app query: an assignment without a note has note = null", !!open1 && open1.note === null);
    const tRes = await teacher1.from("module_assignments").select(ASSIGNMENT_SELECT).eq("id", assignmentId).maybeSingle();
    const tRow = normaliseAssignments(tRes.data ? [tRes.data] : [])[0];
    check("app query: a teacher can run the same select for their own assignment", !tRes.error && tRow?.note?.note === "I learned to ask open questions." && tRow?.module?.title === `E2E Module ${tag}`, tRes.error?.message);
    const modList = await admin.from("training_modules").select(MODULE_LIST_SELECT).eq("id", moduleId).single();
    check("app query: module list returns the assignment count", !modList.error && modList.data?.module_assignments?.[0]?.count === 2, modList.error?.message);
    const modDetail = await admin.from("training_modules").select(MODULE_DETAIL_SELECT).eq("id", moduleId).single();
    check("app query: module detail returns its resources", !modDetail.error && modDetail.data?.resources?.length === 2, modDetail.error?.message);
    const head = { count: "exact", head: true } as const;
    const [cTotal, cDone, cOverdue] = await Promise.all([
      admin.from("module_assignments").select("id", head),
      admin.from("module_assignments").select("id", head).eq("status", "completed"),
      admin.from("module_assignments").select("id", head).neq("status", "completed").lt("due_date", "2100-01-01"),
    ]);
    check("app query: dashboard head-count requests work", !cTotal.error && !cDone.error && !cOverdue.error && (cDone.count ?? 0) >= 1 && (cTotal.count ?? 0) >= 3, cTotal.error?.message ?? cDone.error?.message ?? cOverdue.error?.message);
    const rm = await admin.from("module_assignments").delete().eq("id", open1!.id).neq("status", "completed").select("id");
    check("app query: unassign removes an unfinished assignment", !rm.error && rm.data?.length === 1, rm.error?.message);

    // ---- persistence with a brand-new session
    const fresh = await signIn(t1.email);
    const { data: persisted } = await fresh.from("module_assignments").select("status").eq("id", assignmentId).single();
    check("data persists across a fresh sign-in", persisted?.status === "completed");

    // ---- deactivation
    await admin.from("profiles").update({ is_active: false }).eq("id", t2.id);
    const { data: deact } = await teacher2.from("module_assignments").select("id");
    check("a deactivated teacher can no longer read anything", deact?.length === 0);
    const deactComplete = await teacher2.rpc("complete_assignment", { p_assignment_id: other.data!.id, p_note: "Should fail" });
    check("a deactivated teacher cannot complete modules", !!deactComplete.error);
    const toInactive = await admin.from("module_assignments").insert({ teacher_id: t2.id, module_id: mod2 as string });
    check("modules cannot be assigned to an inactive teacher", !!toInactive.error);

    // ---- module deletion rules
    const delUsed = await admin.from("training_modules").delete().eq("id", moduleId);
    check("a module with assignments cannot be deleted (archive instead)", ["23001", "23503"].includes(delUsed.error?.code ?? ""), delUsed.error?.code);
  } finally {
    // cleanup
    await service.from("module_assignments").delete().in("teacher_id", [t1.id, t2.id, t3.id]);
    await service.from("training_modules").delete().ilike("title", `E2E %${tag}`);
    for (const u of [adminU, t1, t2, t3]) await service.auth.admin.deleteUser(u.id);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error("E2E crashed:", e);
  process.exit(1);
});
