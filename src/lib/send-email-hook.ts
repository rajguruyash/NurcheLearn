import { Webhook } from "standardwebhooks";
import { z } from "zod";
import { otpSchema } from "@/lib/validation";

/**
 * Supabase "Send Email" hook (Authentication > Hooks).
 *
 * Supabase Auth still creates the one-time code, remembers it and checks it when the user types it in. With the hook
 * switched on it does not email the code itself: it calls POST /api/auth/send-email on this app, signed with the hook
 * secret (Standard Webhooks), and the app sends the email with the Resend SDK.
 * https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook
 */

/** The parts of the payload we read. Anything else Supabase sends is ignored. */
export const hookPayloadSchema = z.object({
  user: z.object({ email: z.string().trim().toLowerCase().email() }),
  email_data: z.object({
    token: otpSchema,
    email_action_type: z.string(),
  }),
});
export type HookPayload = z.infer<typeof hookPayloadSchema>;

/**
 * Email types that carry the sign-in code. The app only signs in existing users (shouldCreateUser: false), which
 * Supabase reports as "magiclink"; "signup" is what it uses for an account whose address is not confirmed yet.
 * Nothing else (recovery, invite, email change, reauthentication) is used by this app.
 */
const SIGN_IN_TYPES = new Set(["magiclink", "signup"]);
export const isSignInEmail = (emailActionType: string) => SIGN_IN_TYPES.has(emailActionType);

/** The hook secret in the environment is missing or not a Supabase hook secret. */
export class HookConfigError extends Error {}
/** The request was not signed by whoever holds the secret, or it is too old or too new. */
export class HookSignatureError extends Error {}

/**
 * Checks the Standard Webhooks signature over the raw body (the exact bytes Supabase sent) and the timestamp
 * (five minutes either way). Supabase shows the secret as "v1,whsec_<base64>"; the library wants "whsec_<base64>".
 */
export function verifyHook(rawBody: string, headers: Headers, secret: string): void {
  let webhook: Webhook;
  try {
    webhook = new Webhook(secret.trim().replace(/^v1,/, ""));
  } catch {
    throw new HookConfigError("SEND_EMAIL_HOOK_SECRET is not a valid Supabase hook secret (it looks like v1,whsec_...).");
  }
  try {
    // jsonParse: false = only check the signature; the body is parsed and validated separately.
    webhook.verify(rawBody, Object.fromEntries(headers.entries()), { jsonParse: false });
  } catch {
    throw new HookSignatureError("The request signature is not valid.");
  }
}

export type SignInEmail = { subject: string; html: string; text: string };

/** The sign-in code email. `code` is digits only (checked), so nothing needs escaping. */
export function buildSignInEmail(code: string): SignInEmail {
  if (!/^\d{6,10}$/.test(code)) throw new Error("The sign-in code must be 6 to 10 digits.");
  const subject = `${code} is your Nurche Learn sign-in code`;
  const text =
    `Your Nurche Learn sign-in code is ${code}\n\n` +
    "Enter it on the sign-in page. It works once and expires soon.\n" +
    "If you did not ask for it, ignore this email: nobody can sign in without the code.\n";
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f6f8f7;font-family:Inter,Arial,Helvetica,sans-serif;color:#111827">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0">Use this code to sign in to Nurche Learn.</div>
    <div style="max-width:480px;margin:0 auto;padding:32px 20px">
      <p style="margin:0 0 20px;font-size:18px;font-weight:600;color:#14532d">Nurche <span style="font-weight:400;color:#6b7280">Learn</span></p>
      <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px">
        <p style="margin:0 0 8px;font-size:15px">Your sign-in code is</p>
        <p style="margin:0 0 16px;font-size:34px;font-weight:700;letter-spacing:8px;color:#2f7d46">${code}</p>
        <p style="margin:0;font-size:14px;line-height:1.5;color:#4b5563">Enter it on the sign-in page. It works once and expires soon. If you did not ask for it, you can ignore this email: nobody can sign in without the code.</p>
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#9ca3af">Nurche Learn is an internal tool for Nurche teachers.</p>
    </div>
  </body>
</html>`;
  return { subject, html, text };
}
