import { randomUUID } from "node:crypto";
import { getRoleProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET, FILE_TYPES, MAX_FILE_BYTES, checkFile, extensionOf, safeFileName } from "@/lib/module-files";

function fail(status: number, error: string) {
  return Response.json({ ok: false, error }, { status });
}

/**
 * Admin only. Stores one file in the private bucket and answers with where it is.
 * The browser never talks to Storage: the file goes through here, is checked, and is saved with the service role.
 */
export async function POST(request: Request) {
  if (!(await getRoleProfile("admin"))) return fail(401, "Your session has expired or you do not have permission to do that. Please sign in again.");

  // Refuse an oversized upload before reading it.
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_FILE_BYTES + 100_000) return fail(413, "That file is larger than 10 MB.");

  let file: File | null = null;
  try {
    const entry = (await request.formData()).get("file");
    if (entry instanceof File) file = entry;
  } catch {
    return fail(400, "The upload could not be read.");
  }
  if (!file) return fail(400, "Choose a file to upload.");
  const problem = checkFile(file.name, file.size);
  if (problem) return fail(400, problem);

  const name = safeFileName(file.name);
  const type = FILE_TYPES[extensionOf(name)];
  const path = `modules/${randomUUID()}/${name}`;
  const { error } = await createAdminClient()
    .storage.from(BUCKET)
    .upload(path, await file.arrayBuffer(), { contentType: type.mime, upsert: false });
  if (error) {
    console.error("[files] upload failed:", error.message);
    return fail(502, "The file could not be saved. Please try again.");
  }
  return Response.json({ ok: true, storage_path: path, file_name: name, mime_type: type.mime, size_bytes: file.size, kind: type.kind });
}
