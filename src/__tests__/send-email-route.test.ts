import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";

// The Resend SDK is replaced: no network, and we can see exactly what the route would send.
const mocks = vi.hoisted(() => ({ send: vi.fn(), apiKeys: [] as string[] }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: mocks.send };
    constructor(apiKey: string) {
      mocks.apiKeys.push(apiKey);
    }
  },
}));

import * as route from "@/app/api/auth/send-email/route";

const KEY = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64");
const SECRET = `v1,whsec_${KEY}`;
const API_KEY = "re_test_key_do_not_log_me";
const CODE = "482913";
const signer = new Webhook(`whsec_${KEY}`);

/** A payload shaped like Supabase's Send Email hook documentation. */
function body(emailData: Record<string, unknown> = {}, user: Record<string, unknown> = {}) {
  return JSON.stringify({
    user: { id: "u1", aud: "authenticated", role: "authenticated", email: "Teacher@Example.test", app_metadata: {}, user_metadata: {}, ...user },
    email_data: {
      token: CODE,
      token_hash: "hash",
      redirect_to: "http://localhost:3000/",
      email_action_type: "magiclink",
      site_url: "http://localhost:9999",
      token_new: "",
      token_hash_new: "",
      ...emailData,
    },
  });
}

function request(text: string, { id = "msg_1", at = new Date(), sign = true, secret = signer }: { id?: string; at?: Date; sign?: boolean; secret?: Webhook } = {}) {
  const headers = new Headers({ "content-type": "application/json" });
  if (sign) {
    headers.set("webhook-id", id);
    headers.set("webhook-timestamp", String(Math.floor(at.getTime() / 1000)));
    headers.set("webhook-signature", secret.sign(id, at, text));
  }
  return new Request("https://example.test/api/auth/send-email", { method: "POST", headers, body: text });
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("SEND_EMAIL_HOOK_SECRET", SECRET);
  vi.stubEnv("RESEND_API_KEY", API_KEY);
  vi.stubEnv("AUTH_EMAIL_FROM", "");
  mocks.send.mockReset();
  mocks.send.mockResolvedValue({ data: { id: "email_1" }, error: null });
  mocks.apiKeys.length = 0;
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  errorLog.mockRestore();
});

/** Everything the route wrote to the log, as one string. */
const logged = () => JSON.stringify(errorLog.mock.calls);

describe("POST /api/auth/send-email", () => {
  it("emails the code to the user with the Resend SDK and answers 200 with {}", async () => {
    const res = await route.POST(request(body()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({});

    expect(mocks.apiKeys).toEqual([API_KEY]);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    const [message, options] = mocks.send.mock.calls[0];
    expect(message.to).toBe("teacher@example.test");
    expect(message.from).toBe("Nurche Learn <onboarding@resend.dev>");
    expect(message.subject).toBe(`${CODE} is your Nurche Learn sign-in code`);
    expect(message.text).toContain(CODE);
    expect(message.html).toContain(CODE);
    expect(message.tags).toEqual([{ name: "category", value: "sign_in_code" }]);
    // Supabase's message id is the idempotency key, so a retried call cannot email the code twice.
    expect(options).toEqual({ idempotencyKey: "msg_1" });
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("sends from AUTH_EMAIL_FROM when it is set", async () => {
    vi.stubEnv("AUTH_EMAIL_FROM", "Nurche Learn <login@example.test>");
    await route.POST(request(body()));
    expect(mocks.send.mock.calls[0][0].from).toBe("Nurche Learn <login@example.test>");
  });

  it("also handles the signup type (an account whose address is not confirmed yet)", async () => {
    const res = await route.POST(request(body({ email_action_type: "signup" })));
    expect(res.status).toBe(200);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("has no GET, PUT or DELETE handler, so Next answers those with 405", () => {
    expect(route.POST).toBeTypeOf("function");
    for (const method of ["GET", "PUT", "PATCH", "DELETE"]) expect((route as Record<string, unknown>)[method]).toBeUndefined();
  });

  describe("refuses anything that was not signed by Supabase with the hook secret", () => {
    it("401 without the signature headers", async () => {
      const res = await route.POST(request(body(), { sign: false }));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: { http_code: 401, message: "Invalid signature." } });
      expect(mocks.send).not.toHaveBeenCalled();
    });

    it("401 when signed with another secret", async () => {
      const other = new Webhook(`whsec_${Buffer.from("another-secret-another-secret-12").toString("base64")}`);
      const res = await route.POST(request(body(), { secret: other }));
      expect(res.status).toBe(401);
      expect(mocks.send).not.toHaveBeenCalled();
    });

    it("401 when the body was changed after signing (someone else's address)", async () => {
      const signedFor = request(body());
      const tampered = new Request(signedFor.url, { method: "POST", headers: signedFor.headers, body: body({}, { email: "victim@example.test" }) });
      const res = await route.POST(tampered);
      expect(res.status).toBe(401);
      expect(mocks.send).not.toHaveBeenCalled();
    });

    it("401 for a replay older than five minutes", async () => {
      const res = await route.POST(request(body(), { at: new Date(Date.now() - 6 * 60_000) }));
      expect(res.status).toBe(401);
      expect(mocks.send).not.toHaveBeenCalled();
    });
  });

  describe("refuses a signed request that is not a sign-in code email", () => {
    it("400 for types this app does not use", async () => {
      for (const type of ["recovery", "invite", "email_change", "reauthentication"]) {
        const res = await route.POST(request(body({ email_action_type: type })));
        expect(res.status, type).toBe(400);
        expect((await res.json()).error.http_code).toBe(400);
      }
      expect(mocks.send).not.toHaveBeenCalled();
    });

    it("400 for a bad code, a missing address, or a body that is not JSON", async () => {
      expect((await route.POST(request(body({ token: "12ab56" })))).status).toBe(400);
      expect((await route.POST(request(body({}, { email: undefined })))).status).toBe(400);
      expect((await route.POST(request("this is not json"))).status).toBe(400);
      expect(mocks.send).not.toHaveBeenCalled();
    });
  });

  describe("when it is not set up", () => {
    it("500 and a log line when the Resend key or the hook secret is missing, without echoing either", async () => {
      for (const name of ["RESEND_API_KEY", "SEND_EMAIL_HOOK_SECRET"]) {
        vi.stubEnv(name, "");
        const res = await route.POST(request(body()));
        expect(res.status, name).toBe(500);
        expect(JSON.stringify(await res.json())).not.toMatch(/re_test|whsec/);
        vi.stubEnv("RESEND_API_KEY", API_KEY);
        vi.stubEnv("SEND_EMAIL_HOOK_SECRET", SECRET);
      }
      expect(mocks.send).not.toHaveBeenCalled();
    });

    it("500 (not 401) when the hook secret in the environment is not a Supabase hook secret", async () => {
      vi.stubEnv("SEND_EMAIL_HOOK_SECRET", "not a hook secret");
      const res = await route.POST(request(body()));
      expect(res.status).toBe(500);
      expect(logged()).toContain("SEND_EMAIL_HOOK_SECRET");
      expect(logged()).not.toContain("not a hook secret");
    });
  });

  it("502 when Resend refuses the message (for example an unverified domain), and logs why", async () => {
    mocks.send.mockResolvedValue({
      data: null,
      error: { name: "validation_error", statusCode: 403, message: "You can only send testing emails to your own email address." },
    });
    const res = await route.POST(request(body()));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: { http_code: 502, message: "The email service refused the message." } });
    expect(logged()).toContain("validation_error");
    expect(logged()).toContain("You can only send testing emails");
  });

  it("never writes the code, the address or the keys to the log, on any failure", async () => {
    mocks.send.mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", statusCode: 429, message: "Too many requests" } });
    await route.POST(request(body()));
    await route.POST(request(body({ email_action_type: "recovery" })));
    await route.POST(request(body(), { sign: false }));
    vi.stubEnv("SEND_EMAIL_HOOK_SECRET", "broken");
    await route.POST(request(body()));
    expect(errorLog).toHaveBeenCalled();
    for (const secret of [CODE, "teacher@example.test", API_KEY, KEY, "whsec_"]) {
      expect(logged().toLowerCase(), secret).not.toContain(secret.toLowerCase());
    }
  });
});
