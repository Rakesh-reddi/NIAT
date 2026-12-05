import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  LOCAL_SANDBOX_ACCOUNTS,
  SANDBOX_COOKIE_NAME,
  signSandboxSessionToken,
} from "@/lib/auth/session";
import { isLocalSandboxMode, validateEnv } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

export async function POST(request: NextRequest) {
  const env = validateEnv();
  if (env.mode === "unconfigured") {
    return NextResponse.json(
      {
        error:
          "Cloud Supabase environment variables are missing. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email and password." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  if (env.mode === "local_sandbox" && isLocalSandboxMode()) {
    const match = LOCAL_SANDBOX_ACCOUNTS.find(
      (acc) => acc.email === email && acc.password === password
    );
    if (!match) {
      return NextResponse.json(
        { error: "Invalid sandbox credentials." },
        { status: 401 }
      );
    }

    const token = signSandboxSessionToken(match.actor);
    const res = NextResponse.json({
      ok: true,
      role: match.actor.role,
      fullName: match.actor.fullName,
    });
    res.cookies.set(SANDBOX_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Invalid login credentials." },
        { status: 401 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, full_name")
      .eq("auth_user_id", data.user.id)
      .maybeSingle();

    if (!profile) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            "Authenticated account has no application profile/role assigned. Run scripts/create-admin.ts or assign a profile row.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      ok: true,
      userId: data.user.id,
      role: profile.role,
      fullName: profile.full_name,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication failed." },
      { status: 500 }
    );
  }
}
