import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session cookie on every request and bounces signed-out
 * visitors away from /admin and /teacher. Role checks happen in the layouts, the
 * server actions and Row Level Security: this is only the first gate.
 */
/** Names of required environment variables that are not set (read statically so the build can inline them). */
function missingEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  return missing;
}

export async function proxy(request: NextRequest) {
  // A deploy with a variable missing or misspelt would otherwise fail with an opaque 500 on every page.
  const missing = missingEnv();
  if (missing.length) {
    return new NextResponse(
      `Nurche Learn is not configured. Missing environment variable(s): ${missing.join(", ")}.\n` +
        "Add them in your hosting dashboard (or .env.local) and redeploy / restart.",
      { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;
  const protectedPath = pathname.startsWith("/admin") || pathname.startsWith("/teacher");
  if (!data.user && protectedPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // api/auth/send-email is called by Supabase Auth (signed with the hook secret), never by a signed-in browser.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|brand/|api/auth/send-email|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
