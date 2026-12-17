import { Resend } from "resend";
import {
  buildSignInEmail,
  hookPayloadSchema,
  HookConfigError,
  isSignInEmail,
  verifyHook,
} from "@/lib/send-email-hook";

/** Only reaches the Resend account's own inbox until a domain is verified in Resend; set AUTH_EMAIL_FROM after that. */
const DEFAULT_FROM = "Nurche Learn <onboarding@resend.dev>";

/** A failure the way Supabase reads it: a non-2xx status and { error: { http_code, message } }. */
function fail(status: number, message: string) {
  return Response.json({ error: { http_code: status, message } }, { status });
}

/**
 * Supabase "Send Email" hook: emails the sign-in code with Resend.
 * Called only by Supabase Auth, signed with the hook secret. Never logs the code, the address or the keys.
 */
export async function POST(request: Request) {
  // Read inside the handler: on Cloudflare Workers the variables are only there while a request is being served.
  const secret = process.env.SEND_EMAIL_HOOK_SECRET;
  const apiKey = process.env.RESEND_API_KEY;
  if (!secret || !apiKey) {
    console.error("[send-email-hook] not configured: set SEND_EMAIL_HOOK_SECRET and RESEND_API_KEY.");
    return fail(500, "Email sending is not configured.");
  }

  const rawBody = await request.text();
  try {
    verifyHook(rawBody, request.headers, secret);
  } catch (e) {
    if (e instanceof HookConfigError) {
      console.error("[send-email-hook]", e.message);
      return fail(500, "Email sending is not configured.");
    }
    return fail(401, "Invalid signature.");
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return fail(400, "The request body is not valid JSON.");
  }
  const parsed = hookPayloadSchema.safeParse(json);
  if (!parsed.success) return fail(400, "The request body is not what the Send Email hook sends.");
  const { user, email_data } = parsed.data;
  if (!isSignInEmail(email_data.email_action_type)) {
    console.error("[send-email-hook] no email is defined for the type:", email_data.email_action_type);
    return fail(400, "This email type is not used by Nurche Learn.");
  }

  const { subject, html, text } = buildSignInEmail(email_data.token);
  const { error } = await new Resend(apiKey).emails.send(
    {
      from: process.env.AUTH_EMAIL_FROM || DEFAULT_FROM,
      to: user.email,
      subject,
      html,
      text,
      tags: [{ name: "category", value: "sign_in_code" }],
    },
    // Supabase signs every message with a stable id, so a retried call never sends the email twice.
    { idempotencyKey: request.headers.get("webhook-id") ?? undefined },
  );
  if (error) {
    console.error("[send-email-hook] Resend refused the email:", error.name, error.statusCode, error.message);
    return fail(502, "The email service refused the message.");
  }
  return Response.json({});
}
