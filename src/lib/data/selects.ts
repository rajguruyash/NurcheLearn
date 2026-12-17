import type { AssignmentRow, CompletionNote } from "@/lib/types";

/**
 * The PostgREST select strings the app uses, kept in one plain module so that scripts/e2e.ts can run the
 * very same strings against a real project (an embed that PostgREST rejects would otherwise only show up in a browser).
 */

/** An assignment with its teacher, module and (if completed) the teacher's note. */
export const ASSIGNMENT_SELECT =
  "id, teacher_id, module_id, assigned_at, due_date, status, started_at, completed_at, " +
  "teacher:profiles!teacher_id(full_name, email), module:training_modules(title, description, status), " +
  "note:completion_notes(id, assignment_id, teacher_id, note, submitted_at)";

/** Every module plus how many assignments it has. */
export const MODULE_LIST_SELECT = "*, module_assignments(count)";

/** One module with its resource links. */
export const MODULE_DETAIL_SELECT = "*, resources:module_resources(*)";

type RawAssignment = Omit<AssignmentRow, "note"> & { note: CompletionNote | CompletionNote[] | null };

/** completion_notes.assignment_id is unique, so PostgREST returns an object; an array is handled too. */
export function normaliseAssignments(rows: unknown): AssignmentRow[] {
  return ((rows ?? []) as RawAssignment[]).map((r) => ({
    ...r,
    note: Array.isArray(r.note) ? (r.note[0] ?? null) : r.note,
  }));
}
