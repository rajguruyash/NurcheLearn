import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET } from "@/lib/module-files";
import type { ModuleResource } from "@/lib/types";

/** Gives every resource an `href`: the link itself, or a signed address (valid one hour) for an uploaded file. */
export async function withHrefs(resources: ModuleResource[]): Promise<ModuleResource[]> {
  const paths = resources.map((r) => r.storage_path).filter((p): p is string => !!p);
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data, error } = await createAdminClient().storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (error) console.error("[files] could not sign file addresses:", error.message);
    for (const item of data ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  return resources.map((r) => ({ ...r, href: r.storage_path ? (signed.get(r.storage_path) ?? null) : r.url }));
}
