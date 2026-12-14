/**
 * Caching layer for Acuity API responses.
 * Uses a bounded per-instance in-memory cache with stale-on-error fallback,
 * paired with CDN Cache-Control headers on API responses.
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

type CacheResult<T> = { data: T; cached: boolean; cachedAt?: string; stale?: boolean };

const MAX_CACHE_ENTRIES = 200;
const STALE_RETENTION_MULTIPLIER = 4;

// Bounded per-instance in-memory cache
const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<CacheResult<unknown>>>();

function limitSize(entries: Map<string, unknown>): void {
  if (entries.size > MAX_CACHE_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) entries.delete(oldest);
  }
}

function pruneExpiredEntries(now: number): void {
  for (const [entryKey, entry] of memoryCache.entries()) {
    if (now - entry.timestamp >= entry.ttl * STALE_RETENTION_MULTIPLIER) {
      memoryCache.delete(entryKey);
    }
  }

  limitSize(memoryCache);
}

// TTL values in milliseconds
export const CacheTTL = {
  IN_FLIGHT_ONLY: 0, // Share a pending read without storing its result.
  SERVICES: 60 * 60 * 1000, // 1 hour - services rarely change
  STYLISTS: 30 * 60 * 1000, // 30 minutes - stylist data
  AVAILABILITY: 10 * 60 * 1000, // 10 minutes - availability
  NEXT_SLOT: 5 * 60 * 1000, // 5 minutes - next available slot
} as const;

/** Get cached value or execute fetcher */
export async function withCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number
): Promise<CacheResult<T>> {
  const now = Date.now();
  const cached = memoryCache.get(key) as CacheEntry<T> | undefined;

  if (cached && now - cached.timestamp < cached.ttl) {
    return {
      data: cached.data,
      cached: true,
      cachedAt: new Date(cached.timestamp).toISOString(),
    };
  }

  // One upstream read per key, including stale-on-error handling. Explicit
  // invalidation may detach this read while its existing callers still await it.
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<CacheResult<T>>;

  const refresh = fetchOrFallback(key, fetcher, cached);
  inFlight.set(key, refresh);
  limitSize(inFlight);
  try {
    const result = await refresh;
    if (ttlMs > 0 && !result.cached && inFlight.get(key) === refresh) {
      const timestamp = Date.now();
      memoryCache.delete(key);
      memoryCache.set(key, { data: result.data, timestamp, ttl: ttlMs });
      pruneExpiredEntries(timestamp);
    }
    return result;
  } finally {
    if (inFlight.get(key) === refresh) inFlight.delete(key);
  }
}

async function fetchOrFallback<T>(
  key: string,
  fetcher: () => Promise<T>,
  cached?: CacheEntry<T>
): Promise<CacheResult<T>> {
  try {
    return { data: await fetcher(), cached: false };
  } catch (error) {
    // If fetch fails but we have stale cache, use it with stale indicator
    if (cached) {
      console.warn(`Cache miss but using stale data for ${key}:`, error);
      return {
        data: cached.data,
        cached: true,
        cachedAt: new Date(cached.timestamp).toISOString(),
        stale: true,
      };
    }
    throw error;
  }
}

/** Clear specific cache key */
export function clearCache(key: string): void {
  inFlight.delete(key);
  memoryCache.delete(key);
}

/** Clear all cache */
export function clearAllCache(): void {
  inFlight.clear();
  memoryCache.clear();
}

/** Generate cache key for availability */
export function availabilityCacheKey(calendarId: number, date?: string): string {
  return `availability:${calendarId}:${date || 'next'}`;
}

/** Generate cache key for services */
export function servicesCacheKey(): string {
  return 'services:all';
}

/** Generate cache key for stylists */
export function stylistsCacheKey(): string {
  return 'stylists:all';
}
