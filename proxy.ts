import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { verifySandboxSessionToken, SANDBOX_COOKIE_NAME } from "@/lib/auth/session";
import {
  getSupabasePublishableKey,
  isLocalSandboxMode,
  validateEnv,
} from "@/lib/env";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/campaigns",
  "/growth-planner",
  "/students",
  "/colleges",
  "/partners",
  "/registrations",
  "/outreach",
  "/marketing-assets",
  "/referrals",
  "/experiments",
  "/automation",
  "/execution-logs",
  "/integrations",
  "/analytics",
  "/ai-analyst",
  "/settings",
  "/help",
  "/ambassador",
  "/api/admin",
  "/api/ambassador",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const protectedRoute = isProtectedPath(pathname);
  const env = validateEnv();

  if (env.mode === "unconfigured") {
    if (pathname.startsWith("/api/admin") || pathname.startsWith("/api/ambassador")) {
      return NextResponse.json(
        { error: "Application environment is not configured.", details: env.errors },
        { status: 503 }
      );
    }
    if (protectedRoute) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("status", "unconfigured");
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (env.mode === "local_sandbox" && isLocalSandboxMode()) {
    if (!protectedRoute) return NextResponse.next();
    const token = request.cookies.get(SANDBOX_COOKIE_NAME)?.value;
    const actor = verifySandboxSessionToken(token);
    if (!actor) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Supabase SSR cookie refresh & session check
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    getSupabasePublishableKey(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({
            request: { headers: request.headers },
          });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (protectedRoute && !user) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
