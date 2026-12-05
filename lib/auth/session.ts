import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { getSupabaseServerKey, isLocalSandboxMode, validateEnv } from "@/lib/env";
import { timingSafeEqualStrings } from "@/lib/security/crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/domain";

export interface AuthenticatedActor {
  profileId: string;
  authUserId: string;
  email: string;
  fullName: string;
  role: UserRole;
  partnerId: string | null;
}

const SANDBOX_COOKIE_NAME = "cge_sandbox_session";

function getSandboxSigningKey(): string {
  return (
    process.env.N8N_INTERNAL_SECRET?.trim() ||
    getSupabaseServerKey().key ||
    "cge-local-sandbox-signing-key-dev-only"
  );
}

export const LOCAL_SANDBOX_ACCOUNTS: Array<{
  email: string;
  password: string;
  actor: AuthenticatedActor;
}> = [
  {
    email: "admin@campusgrowth.local",
    password: "AdminDemo!2026",
    actor: {
      profileId: "00000000-0000-4000-9000-000000000001",
      authUserId: "00000000-0000-4000-9000-000000000001",
      email: "admin@campusgrowth.local",
      fullName: "Aarav Admin (Prototype)",
      role: "admin",
      partnerId: null,
    },
  },
  {
    email: "growth@campusgrowth.local",
    password: "GrowthDemo!2026",
    actor: {
      profileId: "00000000-0000-4000-9000-000000000002",
      authUserId: "00000000-0000-4000-9000-000000000002",
      email: "growth@campusgrowth.local",
      fullName: "Neha Growth Manager",
      role: "growth_manager",
      partnerId: null,
    },
  },
  {
    email: "ambassador@campusgrowth.local",
    password: "AmbassadorDemo!2026",
    actor: {
      profileId: "00000000-0000-4000-9000-000000000003",
      authUserId: "00000000-0000-4000-9000-000000000003",
      email: "ambassador@campusgrowth.local",
      fullName: "Karthik Campus Partner",
      role: "campus_ambassador",
      partnerId: "00000000-0000-4000-b200-000000000001",
    },
  },
];

export function signSandboxSessionToken(actor: AuthenticatedActor): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...actor,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    }),
    "utf8"
  ).toString("base64url");
  const sig = createHmac("sha256", getSandboxSigningKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySandboxSessionToken(
  token: string | undefined
): AuthenticatedActor | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac("sha256", getSandboxSigningKey())
    .update(payload)
    .digest("base64url");
  if (!timingSafeEqualStrings(sig, expected)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as AuthenticatedActor & { exp?: number };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (!parsed.role || !parsed.profileId) return null;
    return {
      profileId: parsed.profileId,
      authUserId: parsed.authUserId,
      email: parsed.email,
      fullName: parsed.fullName,
      role: parsed.role,
      partnerId: parsed.partnerId ?? null,
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedActor(): Promise<AuthenticatedActor | null> {
  const env = validateEnv();
  if (env.mode === "unconfigured") {
    return null;
  }

  if (env.mode === "local_sandbox" && isLocalSandboxMode()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(SANDBOX_COOKIE_NAME)?.value;
    return verifySandboxSessionToken(token);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;

    const admin = createSupabaseAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("id, auth_user_id, full_name, email, role, partner_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (!profile) return null;

    return {
      profileId: profile.id,
      authUserId: profile.auth_user_id,
      email: profile.email || user.email || "",
      fullName: profile.full_name,
      role: profile.role as UserRole,
      partnerId: profile.partner_id ?? null,
    };
  } catch {
    return null;
  }
}

export function canAccessAdminStaffRoutes(role: UserRole): boolean {
  return role === "admin" || role === "growth_manager";
}

export function canManageSystemSettings(role: UserRole): boolean {
  return role === "admin";
}

export async function requireActor(
  allowedRoles?: UserRole[]
): Promise<
  | { ok: true; actor: AuthenticatedActor }
  | { ok: false; status: 401 | 403; error: string }
> {
  const actor = await getAuthenticatedActor();
  if (!actor) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (allowedRoles && !allowedRoles.includes(actor.role)) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: your role does not permit this operation.",
    };
  }
  return { ok: true, actor };
}

export { SANDBOX_COOKIE_NAME };
