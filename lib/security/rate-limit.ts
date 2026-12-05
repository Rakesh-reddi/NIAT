interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * In-memory sliding window rate limiter suitable for edge/serverless instances.
 * Bounds memory by pruning expired buckets when map grows above 5,000 keys.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000,
  nowMs = Date.now()
): RateLimitResult {
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      const fresh = b.timestamps.filter((t) => nowMs - t < windowMs);
      if (fresh.length === 0) buckets.delete(k);
    }
  }

  const bucket = buckets.get(key) ?? { timestamps: [] };
  const valid = bucket.timestamps.filter((t) => nowMs - t < windowMs);

  if (valid.length >= maxRequests) {
    const oldest = valid[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (nowMs - oldest)) / 1000)
    );
    buckets.set(key, { timestamps: valid });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  valid.push(nowMs);
  buckets.set(key, { timestamps: valid });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - valid.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitsForTests(): void {
  buckets.clear();
}
