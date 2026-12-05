import { timingSafeEqualStrings } from "@/lib/security/crypto";

export function verifyInternalAutomationRequest(
  headers: Headers,
  configuredSecret = process.env.N8N_INTERNAL_SECRET
): { ok: true } | { ok: false; status: 401 | 503; error: string } {
  const secret = configuredSecret?.trim();
  if (!secret || secret.length < 16) {
    return {
      ok: false,
      status: 503,
      error: "N8N_INTERNAL_SECRET is not configured on the server.",
    };
  }

  const headerSecret =
    headers.get("x-cge-internal-secret") ??
    headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";

  if (!timingSafeEqualStrings(headerSecret.trim(), secret)) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized internal automation request.",
    };
  }

  return { ok: true };
}
