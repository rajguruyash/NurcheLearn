import { z } from "zod";

const trimmed = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long (${max} characters maximum).`);

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.");

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6,10}$/, "Enter the numeric code from your email.");

/** 72 is the most characters Supabase (bcrypt) uses. Not trimmed: spaces are allowed inside a password. */
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.");

export const teacherSchema = z.object({
  full_name: trimmed("Full name", 120),
  email: emailSchema,
  /** Optional: leave empty to keep sign-in by emailed code only (or the current password on edit). */
  password: passwordSchema.optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long.")
    .regex(/^[+\d][\d\s()-]*$/, "Use digits, spaces and + - ( ) only.")
    .optional()
    .or(z.literal("")),
});

export const resourceSchema = z.object({
  title: trimmed("Resource title", 160),
  url: z
    .string()
    .trim()
    .url("Enter a full link starting with http:// or https://.")
    .refine((u) => /^https?:\/\//i.test(u), "Only http:// and https:// links are allowed."),
  resource_type: z.enum(["video", "document", "other"]),
});

export const moduleSchema = z.object({
  title: trimmed("Title", 160),
  description: trimmed("Description", 600),
  content: trimmed("Training content", 40000),
  resources: z.array(resourceSchema).max(20, "A module can have up to 20 resources."),
});

export const assignSchema = z.object({
  teacherIds: z.array(z.string().uuid()).min(1, "Select at least one teacher."),
  moduleIds: z.array(z.string().uuid()).min(1, "Select at least one module."),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
    .optional()
    .or(z.literal("")),
});

export const completionSchema = z.object({
  assignmentId: z.string().uuid(),
  note: z
    .string()
    .trim()
    .min(1, "A completion note is required. Tell us what you learned or how you will apply it.")
    .max(5000, "The note is too long (5000 characters maximum)."),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}
