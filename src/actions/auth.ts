"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailSchema, otpSchema } from "@/lib/validation";
import { getCurrentProfile, homePathFor } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";

const GENERIC_SENT =
  "If that email belongs to a Nurche Learn account, a sign-in code is on its way. It can take a minute to arrive.";

/** Step 1: email a one-time code (Supabase Auth, delivered through Resend SMTP). */
export async function requestOtp(emailInput: string): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(emailInput);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const email = parsed.data;

  // Only registered, active accounts get a code. The answer is the same either way,
  // so the form cannot be used to find out which emails are registered.
  // profiles.email is always stored lower-case (Supabase Auth lower-cases emails), so an exact match is right;
  // ilike would treat "_" in an address as a wildcard.
  let profile: { is_active: boolean } | null = null;
  try {
    const { data, error } = await createAdminClient().from("profiles").select("is_active").eq("email", email).maybeSingle();
    // A failed lookup (wrong project URL or key, network, database down) must not look like "code sent".
    if (error) throw new Error(error.message);
    profile = data;
  } catch (e) {
    console.error("[auth] could not look up the account:", e instanceof Error ? e.message : e);
    return { ok: false, error: "We could not send the code right now. Please try again shortly." };
  }
  if (!profile || !profile.is_active) return { ok: true, message: GENERIC_SENT };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) {
    if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
      return { ok: false, error: "Please wait a minute before asking for another code." };
    }
    console.error("[auth] signInWithOtp failed:", error.code, error.message);
    return { ok: false, error: "We could not send the code right now. Please try again shortly." };
  }
  return { ok: true, message: GENERIC_SENT };
}

/** Step 2: check the code, start the session, and say where to go. */
export async function verifyOtp(emailInput: string, codeInput: string): Promise<ActionResult<{ redirectTo: string }>> {
  const email = emailSchema.safeParse(emailInput);
  const code = otpSchema.safeParse(codeInput);
  if (!email.success) return { ok: false, error: email.error.issues[0].message };
  if (!code.success) return { ok: false, error: code.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error) {
    return { ok: false, error: "That code is not valid or has expired. Check the latest email, or request a new code." };
  }
  const profile = await getCurrentProfile();
  if (!profile) {
    await supabase.auth.signOut();
    return { ok: false, error: "This account is not active. Please contact a Nurche admin." };
  }
  return { ok: true, data: { redirectTo: homePathFor(profile.role) } };
}

/** Email and password sign-in, for admins and teachers. The same message for a wrong email and a wrong password. */
export async function signInWithPassword(emailInput: string, password: string): Promise<ActionResult<{ redirectTo: string }>> {
  const email = emailSchema.safeParse(emailInput);
  if (!email.success) return { ok: false, error: email.error.issues[0].message };
  if (!password) return { ok: false, error: "Enter your password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error) {
    if (error.status === 429) return { ok: false, error: "Too many attempts. Please wait a minute and try again." };
    return { ok: false, error: "That email and password do not match. Check them, or sign in with an emailed code." };
  }
  const profile = await getCurrentProfile();
  if (!profile) {
    await supabase.auth.signOut();
    return { ok: false, error: "This account is not active. Please contact a Nurche admin." };
  }
  return { ok: true, data: { redirectTo: homePathFor(profile.role) } };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
