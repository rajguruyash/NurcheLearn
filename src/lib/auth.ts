import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

/**
 * The signed-in user's profile, or null (signed out, no profile, or deactivated).
 * Cached per request so a layout and its page do not each hit the database.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle();
  if (!data || !data.is_active) return null;
  return data as Profile;
});

export function homePathFor(role: Role) {
  return role === "admin" ? "/admin" : "/teacher";
}

/** For pages and layouts: redirect unless the user has the role. */
export async function requireRole(role: Role): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== role) redirect(homePathFor(profile.role));
  return profile;
}

/** For server actions: the profile if the caller is an active member of the role, otherwise null. */
export async function getRoleProfile(role: Role): Promise<Profile | null> {
  const profile = await getCurrentProfile();
  return profile && profile.role === role ? profile : null;
}

/** What a server action returns when the caller's session has expired or the role does not match. */
export const DENIED = {
  ok: false as const,
  error: "Your session has expired or you do not have permission to do that. Please sign in again.",
};
