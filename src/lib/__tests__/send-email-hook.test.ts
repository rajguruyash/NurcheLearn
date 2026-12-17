import { describe, expect, it } from "vitest";
import { Webhook } from "standardwebhooks";
import {
  buildSignInEmail,
  HookConfigError,
  HookSignatureError,
  hookPayloadSchema,
  isSignInEmail,
  verifyHook,
} from "../send-email-hook";

// A hook secret the way Supabase shows it: "v1,whsec_<base64>". The reference library signs the test requests,
// so these tests check our verifier against the implementation Supabase's own documentation uses.
const KEY = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64");
const SUPABASE_SECRET = `v1,whsec_${KEY}`;
const signer = new Webhook(`whsec_${KEY}`);

function signedHeaders(body: string, { id = "msg_1", at = new Date() }: { id?: string; at?: Date } = {}) {
  return new Headers({
    "webhook-id": id,
    "webhook-timestamp": String(Math.floor(at.getTime() / 1000)),
    "webhook-signature": signer.sign(id, at, body),
  });
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

describe("verifyHook", () => {
  const body = '{"hello":"world"}';

  it("accepts a correctly signed request, with the secret as Supabase shows it or without the v1, prefix", () => {
    expect(() => verifyHook(body, signedHeaders(body), SUPABASE_SECRET)).not.toThrow();
    expect(() => verifyHook(body, signedHeaders(body), `whsec_${KEY}`)).not.toThrow();
    expect(() => verifyHook(body, signedHeaders(body), `  ${SUPABASE_SECRET}\n`)).not.toThrow();
  });

  it("accepts the request when several signatures are listed and one of them matches", () => {
    const headers = signedHeaders(body);
    headers.set("webhook-signature", `v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= ${headers.get("webhook-signature")}`);
    expect(() => verifyHook(body, headers, SUPABASE_SECRET)).not.toThrow();
  });

  it("rejects a request without the three signature headers", () => {
    for (const name of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
      const headers = signedHeaders(body);
      headers.delete(name);
      expect(() => verifyHook(body, headers, SUPABASE_SECRET), name).toThrow(HookSignatureError);
    }
    expect(() => verifyHook(body, new Headers(), SUPABASE_SECRET)).toThrow(HookSignatureError);
  });

  it("rejects a request signed with another secret", () => {
    const other = Buffer.from("another-secret-another-secret-12").toString("base64");
    expect(() => verifyHook(body, signedHeaders(body), `v1,whsec_${other}`)).toThrow(HookSignatureError);
  });

  it("rejects a body that was changed after signing", () => {
    expect(() => verifyHook('{"hello":"mallory"}', signedHeaders(body), SUPABASE_SECRET)).toThrow(HookSignatureError);
    expect(() => verifyHook(`${body} `, signedHeaders(body), SUPABASE_SECRET)).toThrow(HookSignatureError);
  });

  it("rejects a message id that was changed after signing", () => {
    const headers = signedHeaders(body);
    headers.set("webhook-id", "msg_2");
    expect(() => verifyHook(body, headers, SUPABASE_SECRET)).toThrow(HookSignatureError);
  });

  it("rejects a request older or newer than five minutes (replays)", () => {
    expect(() => verifyHook(body, signedHeaders(body, { at: minutesAgo(6) }), SUPABASE_SECRET)).toThrow(HookSignatureError);
    expect(() => verifyHook(body, signedHeaders(body, { at: minutesAgo(-6) }), SUPABASE_SECRET)).toThrow(HookSignatureError);
    expect(() => verifyHook(body, signedHeaders(body, { at: minutesAgo(4) }), SUPABASE_SECRET)).not.toThrow();
  });

  it("rejects a signature that is not base64 or a version other than v1", () => {
    const headers = signedHeaders(body);
    headers.set("webhook-signature", "v1,!!!not-base64!!!");
    expect(() => verifyHook(body, headers, SUPABASE_SECRET)).toThrow(HookSignatureError);
    headers.set("webhook-signature", `v2,${signer.sign("msg_1", new Date(), body).split(",")[1]}`);
    expect(() => verifyHook(body, headers, SUPABASE_SECRET)).toThrow(HookSignatureError);
  });

  it("reports a secret that is not a Supabase hook secret as a configuration problem, not a bad signature", () => {
    for (const secret of ["", "   ", "v1,", "not base64 at all!", "v1,whsec_%%%"]) {
      expect(() => verifyHook(body, signedHeaders(body), secret), JSON.stringify(secret)).toThrow(HookConfigError);
    }
  });
});

describe("hookPayloadSchema", () => {
  // Shaped like the example in Supabase's Send Email hook documentation, with its extra fields.
  const supabasePayload = {
    user: {
      id: "8484b834-f29e-4af2-aa0e-9f1c8e8a3b9a",
      aud: "authenticated",
      role: "authenticated",
      email: "Teacher@Example.test",
      phone: "",
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
      identities: [],
      created_at: "2026-12-17T10:00:00Z",
      updated_at: "2026-12-17T10:00:00Z",
      is_anonymous: false,
    },
    email_data: {
      token: "305805",
      token_hash: "7d0b8e5e",
      redirect_to: "http://localhost:3000/",
      email_action_type: "magiclink",
      site_url: "http://localhost:9999",
      token_new: "",
      token_hash_new: "",
    },
  };

  it("reads the address (lower-cased), the code and the type, and ignores the rest", () => {
    const parsed = hookPayloadSchema.parse(supabasePayload);
    expect(parsed.user.email).toBe("teacher@example.test");
    expect(parsed.email_data.token).toBe("305805");
    expect(parsed.email_data.email_action_type).toBe("magiclink");
  });

  it("rejects a code that is not 6 to 10 digits, a missing address and a missing section", () => {
    const withToken = (token: unknown) => ({ ...supabasePayload, email_data: { ...supabasePayload.email_data, token } });
    for (const token of ["12345", "12345a", "<script>", "123 456", "12345678901", "", 482913, null]) {
      expect(hookPayloadSchema.safeParse(withToken(token)).success, String(token)).toBe(false);
    }
    expect(hookPayloadSchema.safeParse({ ...supabasePayload, user: { id: "x" } }).success).toBe(false);
    expect(hookPayloadSchema.safeParse({ ...supabasePayload, user: { email: "not-an-email" } }).success).toBe(false);
    expect(hookPayloadSchema.safeParse({ user: supabasePayload.user }).success).toBe(false);
    expect(hookPayloadSchema.safeParse(null).success).toBe(false);
  });
});

describe("isSignInEmail", () => {
  it("is true only for the types that carry the sign-in code", () => {
    expect(isSignInEmail("magiclink")).toBe(true);
    expect(isSignInEmail("signup")).toBe(true);
    for (const type of ["recovery", "invite", "email_change", "reauthentication", "email", "", "MAGICLINK"]) {
      expect(isSignInEmail(type), type).toBe(false);
    }
  });
});

describe("buildSignInEmail", () => {
  it("puts the code in the subject, the text and the HTML", () => {
    const email = buildSignInEmail("482913");
    expect(email.subject).toBe("482913 is your Nurche Learn sign-in code");
    expect(email.text).toContain("482913");
    expect(email.html).toContain(">482913<");
    expect(email.html.startsWith("<!doctype html>")).toBe(true);
  });

  it("refuses anything but 6 to 10 digits, so nothing can be injected into the HTML", () => {
    for (const code of ["", "12345", "12345a", "<b>123456</b>", "123456\n", "1234567890123"]) {
      expect(() => buildSignInEmail(code), JSON.stringify(code)).toThrow();
    }
  });
});
