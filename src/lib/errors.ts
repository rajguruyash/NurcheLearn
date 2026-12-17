import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Turns a database error into something safe to show. Messages raised by our own
 * functions and triggers (errcode P0001) are written for people; everything else is
 * replaced by a generic line so internals never leak.
 */
export function dbMessage(error: PostgrestError | { code?: string; message: string } | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === "P0001") return error.message;
  if (error.code === "23505") return "That already exists.";
  if (error.code === "23503" || error.code === "23001") return "That item is still in use.";
  if (error.code === "42501") return "You do not have permission to do that.";
  console.error("[db]", error.code, error.message);
  return fallback;
}
