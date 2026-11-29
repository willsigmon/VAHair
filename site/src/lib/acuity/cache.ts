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

const MAX_CACHE_ENTRIES = 200;
const STALE_RETENTION_MULTIPLIER = 4;

// Bounded per-instance in-memory cache
const memoryCache = new Map<string, CacheEntry<unknown>>();

function pruneExpiredEntries(now: number): void {
  for (const [entryKey, entry] of memoryCache.entries()) {
    if (now - entry.timestamp >= entry.ttl * STALE_RETENTION_MULTIPLIER) {
      memoryCache.delete(entryKey);
    }
  }

  // Enforce hard upper bound by evicting oldest entries first
  if (memoryCache.size > MAX_CACHE_ENTRIES) {
    const excess = memoryCache.size - MAX_CACHE_ENTRIES;
    let removed = 0;
    for (const entryKey of memoryCache.keys()) {
      memoryCache.delete(entryKey);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

// TTL values in milliseconds
export const CacheTTL = {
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
): Promise<{ data: T; cached: boolean; cachedAt?: string; stale?: boolean }> {
  const now = Date.now();
  const cached = memoryCache.get(key) as CacheEntry<T> | undefined;

  if (cached && now - cached.timestamp < cached.ttl) {
    return {
      data: cached.data,
      cached: true,
      cachedAt: new Date(cached.timestamp).toISOString(),
    };
  }

  // Fetch fresh data
  try {
    const data = await fetcher();

    const writeTime = Date.now();
    // Refresh insertion order for LRU-like pruning
    memoryCache.delete(key);
    memoryCache.set(key, {
      data,
      timestamp: writeTime,
      ttl: ttlMs,
    });
    pruneExpiredEntries(writeTime);

    return { data, cached: false };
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
  memoryCache.delete(key);
}

/** Clear all cache */
export function clearAllCache(): void {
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
