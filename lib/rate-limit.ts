/**
 * Sliding window rate limiter.
 *
 * Uses in-memory Map as fallback when REDIS_URL is not configured.
 * In production, replace the in-memory store with Redis calls.
 *
 * Usage:
 *   const limited = await rateLimit(ip, 'auth', 10, 900) // 10 req per 15min
 *   if (limited) return new Response('Too Many Requests', { status: 429 })
 */

interface WindowEntry {
  count: number
  resetAt: number
}

// In-memory store — shared across requests in the same process
const store = new Map<string, WindowEntry>()

// Cleanup old entries every 5 minutes to prevent memory leak
setInterval(() => {
  const now = Date.now()
  Array.from(store.entries()).forEach(([key, entry]) => {
    if (entry.resetAt < now) store.delete(key)
  })
}, 5 * 60 * 1000)

/**
 * Check and increment rate limit for a given key.
 *
 * @param identifier   IP address or user ID
 * @param bucket       Logical bucket name (e.g. 'auth', 'api', 'scan')
 * @param limit        Max requests allowed in the window
 * @param windowSecs   Window duration in seconds
 * @returns            true if the request is rate-limited (should be blocked)
 */
export async function rateLimit(
  identifier: string,
  bucket: string,
  limit: number,
  windowSecs: number
): Promise<boolean> {
  // ── Redis path (production) ───────────────────────────────────
  // TODO: When REDIS_URL is set, use Redis INCR + EXPIRE instead of the map.
  // Example with ioredis or @upstash/redis:
  //   const redis = getRedisClient()
  //   const key = `rl:${bucket}:${identifier}`
  //   const count = await redis.incr(key)
  //   if (count === 1) await redis.expire(key, windowSecs)
  //   return count > limit

  // ── In-memory fallback (dev/demo) ────────────────────────────
  const key = `${bucket}:${identifier}`
  const now = Date.now()
  const resetAt = now + windowSecs * 1000

  const entry = store.get(key)

  if (!entry || entry.resetAt < now) {
    // Start new window
    store.set(key, { count: 1, resetAt })
    return false
  }

  entry.count += 1

  if (entry.count > limit) {
    return true // Rate limited
  }

  return false
}

/**
 * Get remaining requests for a key (for X-RateLimit-Remaining header).
 */
export function getRateLimitRemaining(
  identifier: string,
  bucket: string,
  limit: number
): number {
  const key = `${bucket}:${identifier}`
  const entry = store.get(key)
  if (!entry || entry.resetAt < Date.now()) return limit
  return Math.max(0, limit - entry.count)
}
