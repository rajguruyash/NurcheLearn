export type Role = "admin" | "teacher";
export type AssignmentStatus = "pending" | "in_progress" | "completed";
export type ModuleStatus = "active" | "archived";
export type ResourceType = "video" | "document" | "other" | "image";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TrainingModule {
  id: string;
  title: string;
  description: string;
  content: string;
  /** Optional assignment: instructions, questions and links. Teachers answer in their completion note. */
  assignment_text: string | null;
  status: ModuleStatus;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ModuleResource {
  id: string;
  module_id: string;
  title: string;
  /** A web link, or null for an uploaded file. */
  url: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  resource_type: ResourceType;
  position: number;
  /** Where to open it: the link, or a short-lived signed address for a file. Filled in on the server. */
  href?: string | null;
}

export interface CompletionNote {
  id: string;
  assignment_id: string;
  teacher_id: string;
  note: string;
  submitted_at: string;
}

export interface Assignment {
  id: string;
  teacher_id: string;
  module_id: string;
  assigned_at: string;
  due_date: string | null;
  status: AssignmentStatus;
  started_at: string | null;
  completed_at: string | null;
}

export interface AssignmentRow extends Assignment {
  teacher: { full_name: string; email: string } | null;
  module: { title: string; description: string; status: ModuleStatus } | null;
  note: CompletionNote | null;
}

export interface TeacherProgress {
  teacher_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  total_assigned: number;
  completed: number;
  pending: number;
  in_progress: number;
  overdue: number;
  completion_percent: number;
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
