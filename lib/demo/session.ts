import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { getSupabaseServerKey } from "@/lib/env";
import { timingSafeEqualStrings } from "@/lib/security/crypto";

export const DEMO_SESSION_COOKIE = "cge_demo_session";

function getDemoSigningSecret(): string {
  return (
    process.env.N8N_INTERNAL_SECRET?.trim() ||
    getSupabaseServerKey().key ||
    "cge-public-demo-session-signing-key"
  );
}

export function signDemoSessionId(sessionId: string): string {
  const sig = createHmac("sha256", getDemoSigningSecret())
    .update(sessionId)
    .digest("base64url");
  return `${sessionId}.${sig}`;
}

export function verifyDemoSessionCookie(rawCookie: string | undefined): string | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || sessionId.length < 16) return null;
  const expected = createHmac("sha256", getDemoSigningSecret())
    .update(sessionId)
    .digest("base64url");
  return timingSafeEqualStrings(sig, expected) ? sessionId : null;
}

export async function getDemoSessionIdFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifyDemoSessionCookie(cookieStore.get(DEMO_SESSION_COOKIE)?.value);
}
