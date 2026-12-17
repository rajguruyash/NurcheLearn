import { describe, expect, it } from "vitest";
import { checkFile, safeFileName, extensionOf, formatBytes, MAX_FILE_BYTES } from "../module-files";
import { moduleSchema, resourceSchema } from "../validation";

describe("module files", () => {
  it("accepts images and office/pdf files and refuses scripts, svg and html", () => {
    for (const n of ["a.png", "A.JPG", "b.pdf", "c.docx", "d.pptx", "e.xlsx", "f.txt"]) expect(checkFile(n, 1000), n).toBeNull();
    for (const n of ["x.svg", "x.html", "x.js", "x.exe", "noextension", "x.png.exe"]) expect(checkFile(n, 1000), n).not.toBeNull();
  });
  it("refuses empty and oversized files", () => {
    expect(checkFile("a.png", 0)).not.toBeNull();
    expect(checkFile("a.png", MAX_FILE_BYTES)).toBeNull();
    expect(checkFile("a.png", MAX_FILE_BYTES + 1)).toMatch(/10 MB/);
  });
  it("makes storage-safe names and keeps the extension", () => {
    expect(safeFileName("My Lesson (final) é.PNG")).toMatch(/^[A-Za-z0-9._-]+\.png$/);
    expect(safeFileName("../../etc/passwd.pdf")).toBe("etc-passwd.pdf");
    expect(safeFileName("   .png")).toBe("file.png");
    expect(extensionOf("a.b.JPEG")).toBe("jpeg");
  });
  it("formats sizes", () => {
    expect(formatBytes(500)).toBe("1 KB");
    expect(formatBytes(2_621_440)).toBe("2.5 MB");
  });
});

describe("resource schema with files", () => {
  const base = { title: "Slides", resource_type: "document" as const };
  const path = "modules/123e4567-e89b-42d3-a456-426614174000/slides.pdf";
  it("accepts an uploaded file without a link, and a link without a file", () => {
    expect(resourceSchema.safeParse({ ...base, storage_path: path, mime_type: "application/pdf", size_bytes: 1000 }).success).toBe(true);
    expect(resourceSchema.safeParse({ ...base, resource_type: "video", url: "https://youtu.be/x" }).success).toBe(true);
  });
  it("still refuses a bad link, and a path that is not one the upload route made", () => {
    const bad = resourceSchema.safeParse({ ...base, url: "ftp://x" });
    expect(bad.success).toBe(false);
    expect(resourceSchema.safeParse({ ...base, storage_path: "../secrets/other.pdf" }).success).toBe(false);
    expect(resourceSchema.safeParse({ ...base, storage_path: "modules/x/slides.pdf" }).success).toBe(false);
    expect(resourceSchema.safeParse(base).success).toBe(false);
  });
  it("a module can mix links and files", () => {
    const r = moduleSchema.safeParse({ title: "T", description: "D", content: "C", resources: [{ ...base, storage_path: path }, { ...base, resource_type: "video", url: "https://youtu.be/x" }] });
    expect(r.success).toBe(true);
  });
});
