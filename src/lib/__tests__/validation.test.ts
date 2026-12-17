import { describe, expect, it } from "vitest";
import { assignSchema, completionSchema, emailSchema, moduleSchema, otpSchema, passwordSchema, resourceSchema, teacherSchema } from "../validation";

const id = "7d7f8f0e-5c0e-4d4e-9f5c-2d0a4b0f3a11";

describe("completion note", () => {
  it("rejects empty and whitespace-only notes", () => {
    expect(completionSchema.safeParse({ assignmentId: id, note: "" }).success).toBe(false);
    expect(completionSchema.safeParse({ assignmentId: id, note: "   \n\t  " }).success).toBe(false);
  });
  it("accepts a real note and trims it", () => {
    const r = completionSchema.safeParse({ assignmentId: id, note: "  I learned to ask open questions.  " });
    expect(r.success && r.data.note).toBe("I learned to ask open questions.");
  });
  it("rejects notes over 5000 characters", () => {
    expect(completionSchema.safeParse({ assignmentId: id, note: "a".repeat(5001) }).success).toBe(false);
  });
});

describe("resource links", () => {
  const ok = { title: "Intro video", resource_type: "video" as const };
  it("accepts http and https links", () => {
    expect(resourceSchema.safeParse({ ...ok, url: "https://youtu.be/abc" }).success).toBe(true);
    expect(resourceSchema.safeParse({ ...ok, url: "http://example.com/a.pdf" }).success).toBe(true);
  });
  it("rejects other schemes and junk", () => {
    for (const url of ["javascript:alert(1)", "ftp://x.com/a", "not a url", "", "www.example.com"]) {
      expect(resourceSchema.safeParse({ ...ok, url }).success).toBe(false);
    }
  });
  it("requires a title", () => {
    expect(resourceSchema.safeParse({ ...ok, title: " ", url: "https://a.com" }).success).toBe(false);
  });
});

describe("module", () => {
  const base = { title: "T", description: "D", content: "C", resources: [] };
  it("needs title, description and content only", () => {
    expect(moduleSchema.safeParse(base).success).toBe(true);
    expect(moduleSchema.safeParse({ ...base, title: " " }).success).toBe(false);
    expect(moduleSchema.safeParse({ ...base, description: "" }).success).toBe(false);
    expect(moduleSchema.safeParse({ ...base, content: "" }).success).toBe(false);
  });
});

describe("teacher, email, otp, assign", () => {
  it("validates teacher details; phone is optional", () => {
    expect(teacherSchema.safeParse({ full_name: "A B", email: "A@B.com" }).success).toBe(true);
    expect(teacherSchema.safeParse({ full_name: "A B", email: "a@b.com", phone: "" }).success).toBe(true);
    expect(teacherSchema.safeParse({ full_name: "A B", email: "a@b.com", phone: "abc" }).success).toBe(false);
    expect(teacherSchema.safeParse({ full_name: "", email: "a@b.com" }).success).toBe(false);
  });
  it("lower-cases emails", () => {
    expect(emailSchema.parse(" Foo@Bar.COM ")).toBe("foo@bar.com");
  });
  it("accepts numeric codes only", () => {
    expect(otpSchema.safeParse("123456").success).toBe(true);
    expect(otpSchema.safeParse("12ab56").success).toBe(false);
    expect(otpSchema.safeParse("123").success).toBe(false);
  });
  it("assignment needs at least one teacher and one module", () => {
    expect(assignSchema.safeParse({ teacherIds: [], moduleIds: [id] }).success).toBe(false);
    expect(assignSchema.safeParse({ teacherIds: [id], moduleIds: [] }).success).toBe(false);
    expect(assignSchema.safeParse({ teacherIds: [id], moduleIds: [id], dueDate: "2026-12-31" }).success).toBe(true);
  });
});

describe("passwords", () => {
  it("accepts 8 to 72 characters, spaces included, and treats an empty teacher password as 'none'", () => {
    expect(passwordSchema.safeParse("correct horse").success).toBe(true);
    expect(passwordSchema.safeParse("short7!").success).toBe(false);
    expect(passwordSchema.safeParse("x".repeat(73)).success).toBe(false);
    const base = { full_name: "A B", email: "a@b.com" };
    expect(teacherSchema.safeParse({ ...base, password: "" }).success).toBe(true);
    expect(teacherSchema.safeParse(base).success).toBe(true);
    expect(teacherSchema.safeParse({ ...base, password: "12345678" }).success).toBe(true);
    expect(teacherSchema.safeParse({ ...base, password: "1234567" }).success).toBe(false);
  });
});
