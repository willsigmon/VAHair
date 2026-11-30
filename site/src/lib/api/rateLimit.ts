/**
 * Tiny in-memory rate limiter with automatic expired-bucket pruning.
 *
 * Notes:
 * - Works best-effort on serverless (per-instance).
 * - Still helps against accidental hammering / basic scraping.
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds?: number;
}

type Bucket = { count: number; resetAtMs: number };

const MAX_BUCKETS = 500;
const PRUNE_INTERVAL_MS = 60_000;

const buckets = new Map<string, Bucket>();
let lastPruneMs = 0;

function pruneExpiredBuckets(now: number): void {
  if (buckets.size < MAX_BUCKETS && now - lastPruneMs < PRUNE_INTERVAL_MS) {
    return;
  }
  lastPruneMs = now;

  for (const [bucketKey, bucket] of buckets.entries()) {
    if (now >= bucket.resetAtMs) {
      buckets.delete(bucketKey);
    }
  }

  // Enforce hard cap if flooded with distinct IPs inside a single window
  if (buckets.size > MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS;
    let removed = 0;
    for (const bucketKey of buckets.keys()) {
      buckets.delete(bucketKey);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || 'unknown';
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

export function rateLimit(
  request: Request,
  {
    key,
    limit,
    windowMs,
  }: {
    key: string;
    limit: number;
    windowMs: number;
  }
): RateLimitResult {
  const ip = getClientIp(request);
  const now = Date.now();
  pruneExpiredBuckets(now);

  const bucketKey = `${key}:${ip}`;
  const existing = buckets.get(bucketKey);

  if (!existing || now >= existing.resetAtMs) {
    const resetAtMs = now + windowMs;
    buckets.delete(bucketKey);
    buckets.set(bucketKey, { count: 1, resetAtMs });
    return { allowed: true, limit, remaining: Math.max(0, limit - 1), resetAtMs };
  }

  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtMs: existing.resetAtMs,
      retryAfterSeconds,
    };
  }

  existing.count += 1;
  buckets.set(bucketKey, existing);
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetAtMs: existing.resetAtMs,
  };
}
