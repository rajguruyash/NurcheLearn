/** Which files an admin may attach to a module, and how they are named and stored. Plain module: safe to test. */

export const BUCKET = "module-files";
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Extension -> content type. SVG and HTML are left out on purpose: they can carry scripts. */
export const FILE_TYPES: Record<string, { mime: string; kind: "image" | "document" }> = {
  png: { mime: "image/png", kind: "image" },
  jpg: { mime: "image/jpeg", kind: "image" },
  jpeg: { mime: "image/jpeg", kind: "image" },
  gif: { mime: "image/gif", kind: "image" },
  webp: { mime: "image/webp", kind: "image" },
  pdf: { mime: "application/pdf", kind: "document" },
  doc: { mime: "application/msword", kind: "document" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "document" },
  ppt: { mime: "application/vnd.ms-powerpoint", kind: "document" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "document" },
  xls: { mime: "application/vnd.ms-excel", kind: "document" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "document" },
  csv: { mime: "text/csv", kind: "document" },
  txt: { mime: "text/plain", kind: "document" },
};

/** The accept="" value for the file picker. */
export const ACCEPT = Object.keys(FILE_TYPES).map((e) => `.${e}`).join(",");

export function extensionOf(name: string): string {
  const m = /\.([A-Za-z0-9]+)$/.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
}

/** A storage-safe file name: letters, digits, dot, dash, underscore only; keeps the extension. */
export function safeFileName(name: string): string {
  const ext = extensionOf(name);
  const base = name.trim().replace(/\.[A-Za-z0-9]+$/, "").normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 80);
  return `${base || "file"}.${ext}`;
}

/** Checks a file before it is stored. Returns an error message, or null when it is fine. */
export function checkFile(name: string, size: number): string | null {
  const type = FILE_TYPES[extensionOf(name)];
  if (!type) return "That file type is not allowed. Use an image (png, jpg, gif, webp), a PDF, or an Office or text file.";
  if (size <= 0) return "That file is empty.";
  if (size > MAX_FILE_BYTES) return "That file is larger than 10 MB.";
  return null;
}

export function formatBytes(n: number | null | undefined): string {
  if (!n) return "";
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}
