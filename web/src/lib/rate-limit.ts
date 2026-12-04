// Fixed-window, in-memory rate limiter.
//
// This lives inside the app process, so counters reset on restart and are not
// shared between instances. That is enough for a single-instance pilot; switch
// to Redis/Upstash before running more than one app instance.
/** Counter and reset time for one rate-limit key. */
type Bucket = {
  count: number;
  resetAt: number;
};

/**
 * Outcome of a rate-limit check.
 *
 * `resetAt` is an epoch millisecond timestamp; `retryAfterSeconds` is the
 * human-friendly value for a `Retry-After` header and is 0 when allowed.
 */
export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
};

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;
let lastSweep = Date.now();

/** Remove expired buckets to keep the in-memory map bounded. */
function sweep(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  lastSweep = now;
}

/**
 * Consume one request from a fixed-window bucket.
 *
 * A new window starts lazily on the first request after expiry. The map is
 * capped at `MAX_BUCKETS`; when full, expired entries are swept and then the
 * oldest bucket is evicted so memory cannot grow without bound.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();

  if (now - lastSweep >= SWEEP_INTERVAL_MS) sweep(now);

  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      sweep(now);
      if (buckets.size >= MAX_BUCKETS) {
        // Map preserves insertion order, so this evicts the oldest bucket.
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }
    }
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  if (bucket.count >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: bucket.resetAt,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((bucket.resetAt - now) / 1000),
      ),
    };
  }

  bucket.count += 1;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
    retryAfterSeconds: 0,
  };
}
