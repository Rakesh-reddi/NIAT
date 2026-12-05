import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const SAFE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateRandomCode(prefix: string, length = 7): string {
  const bytes = randomBytes(length);
  let suffix = "";
  for (let i = 0; i < length; i++) {
    suffix += SAFE_ALPHABET[bytes[i] % SAFE_ALPHABET.length];
  }
  return `${prefix}-${suffix}`;
}

export function generateReferralCode(): string {
  return generateRandomCode("REF", 7);
}

export function generatePartnerTrackingCode(): string {
  return generateRandomCode("CAMP", 5);
}

export function generatePrivateAccessToken(): string {
  return randomBytes(24).toString("base64url");
}

export function generateClaimToken(): string {
  return randomBytes(16).toString("hex");
}

/**
 * Constant-time string comparison using SHA-256 digests so lengths never leak timing.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}
