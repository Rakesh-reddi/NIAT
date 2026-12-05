import { NextResponse } from "next/server";
import { SANDBOX_COOKIE_NAME } from "@/lib/auth/session";
import { isLocalSandboxMode, validateEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const env = validateEnv();
  if (env.mode === "supabase") {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore signout errors if already expired
    }
  }

  const res = NextResponse.json({ ok: true });
  if (isLocalSandboxMode() || env.mode === "local_sandbox") {
    res.cookies.set(SANDBOX_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return res;
}
