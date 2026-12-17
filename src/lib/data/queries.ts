import "server-only";
import { withHrefs } from "@/lib/module-file-urls";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/progress";
import { ASSIGNMENT_SELECT, MODULE_DETAIL_SELECT, MODULE_LIST_SELECT, normaliseAssignments as normalise } from "@/lib/data/selects";
import type {
  AssignmentRow,
  ModuleResource,
  Profile,
  TeacherProgress,
  TrainingModule,
} from "@/lib/types";

export async function listAssignments(filter: { teacherId?: string; moduleId?: string } = {}): Promise<AssignmentRow[]> {
  const supabase = await createClient();
  let q = supabase.from("module_assignments").select(ASSIGNMENT_SELECT).order("assigned_at", { ascending: false });
  if (filter.teacherId) q = q.eq("teacher_id", filter.teacherId);
  if (filter.moduleId) q = q.eq("module_id", filter.moduleId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return normalise(data);
}

export async function getAssignment(id: string): Promise<AssignmentRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("module_assignments").select(ASSIGNMENT_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? normalise([data])[0] : null;
}

export async function listTeacherProgress(): Promise<TeacherProgress[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("teacher_progress").select("*").order("full_name");
  if (error) throw new Error(error.message);
  return (data ?? []) as TeacherProgress[];
}

export async function getTeacherProgress(id: string): Promise<TeacherProgress | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("teacher_progress").select("*").eq("teacher_id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as TeacherProgress) ?? null;
}

export async function getProfile(id: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  return (data as Profile) ?? null;
}

export type ModuleWithCount = TrainingModule & { assignment_count: number };

export async function listModules(): Promise<ModuleWithCount[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("training_modules")
    .select(MODULE_LIST_SELECT)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((m) => {
    const { module_assignments, ...rest } = m as TrainingModule & { module_assignments: { count: number }[] };
    return { ...rest, assignment_count: module_assignments?.[0]?.count ?? 0 };
  });
}

export async function getModule(id: string): Promise<(TrainingModule & { resources: ModuleResource[] }) | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("training_modules")
    .select(MODULE_DETAIL_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const m = data as TrainingModule & { resources: ModuleResource[] };
  m.resources = await withHrefs([...(m.resources ?? [])].sort((a, b) => a.position - b.position));
  return m;
}

export async function getAdminDashboard() {
  const supabase = await createClient();
  const today = todayIST();
  const count = { count: "exact", head: true } as const;
  // Counts are asked of the database directly (head requests), so they stay exact however many rows exist.
  const [progress, modules, totalQ, completedQ, overdueQ, recentModules, recentAssignments] = await Promise.all([
    listTeacherProgress(),
    supabase.from("training_modules").select("id", count).eq("status", "active"),
    supabase.from("module_assignments").select("id", count),
    supabase.from("module_assignments").select("id", count).eq("status", "completed"),
    supabase.from("module_assignments").select("id", count).neq("status", "completed").lt("due_date", today),
    supabase
      .from("training_modules")
      .select("id, title, description, created_at, is_demo")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("module_assignments").select(ASSIGNMENT_SELECT).order("assigned_at", { ascending: false }).limit(6),
  ]);
  const total = totalQ.count ?? 0;
  const completed = completedQ.count ?? 0;
  const overdue = overdueQ.count ?? 0;
  return {
    progress,
    totalTeachers: progress.length,
    totalModules: modules.count ?? 0,
    totalAssignments: total,
    completed,
    pending: total - completed,
    overdue,
    recentModules: (recentModules.data ?? []) as Pick<TrainingModule, "id" | "title" | "description" | "created_at" | "is_demo">[],
    recentAssignments: normalise(recentAssignments.data),
  };
}

export async function getTeacherAssignments(teacherId: string): Promise<AssignmentRow[]> {
  return listAssignments({ teacherId });
}
