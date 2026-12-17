import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { config, proxy } from "../proxy";

const VARS = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];

function configure() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anon-key");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
}

afterEach(() => vi.unstubAllEnvs());

describe("proxy", () => {
  it("names every missing variable instead of failing with a bare 500", async () => {
    for (const v of VARS) vi.stubEnv(v, "");
    const res = await proxy(new NextRequest("http://localhost:3000/login"));
    expect(res.status).toBe(500);
    const text = await res.text();
    for (const v of VARS) expect(text).toContain(v);
  });

  it("names only the variable that is missing", async () => {
    configure();
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const res = await proxy(new NextRequest("http://localhost:3000/login"));
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(text).not.toContain("NEXT_PUBLIC_SUPABASE_URL");
  });

  it("sends a signed-out visitor from /admin and /teacher pages to /login", async () => {
    configure();
    for (const path of ["/admin", "/admin/teachers/new", "/teacher", "/teacher/training/abc"]) {
      const res = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(res.status, path).toBe(307);
      expect(new URL(res.headers.get("location")!).pathname, path).toBe("/login");
    }
  });

  it("lets a signed-out visitor open the login page", async () => {
    configure();
    const res = await proxy(new NextRequest("http://localhost:3000/login"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("proxy matcher", () => {
  // The matcher is a path pattern whose body is also a valid regular expression.
  const matches = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);

  it("runs on pages and server actions", () => {
    for (const path of ["/", "/login", "/admin", "/admin/teachers/new", "/teacher/training/abc"]) {
      expect(matches(path), path).toBe(true);
    }
  });

  it("skips static files and the Supabase Send Email hook, which is signed by Supabase and has no session", () => {
    for (const path of ["/_next/static/chunks/a.js", "/brand/icon-512.png", "/favicon.ico", "/api/auth/send-email"]) {
      expect(matches(path), path).toBe(false);
    }
  });
});
