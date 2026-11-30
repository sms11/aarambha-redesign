/**
 * Simple in-memory rate limiter.
 * Note: Resets on server restart. For production at scale,
 * use Redis-backed rate limiting (e.g., @upstash/ratelimit).
 */
const requests = new Map<string, { count: number; resetTime: number }>();

interface RateLimitOptions {
  max: number;
  windowMs: number;
}

const DEFAULT_LIMIT: RateLimitOptions = { max: 5, windowMs: 60 * 1000 }; // 5 per minute

export function checkRateLimit(key: string, { max, windowMs }: RateLimitOptions = DEFAULT_LIMIT): boolean {
  const now = Date.now();
  const entry = requests.get(key);

  if (!entry || now > entry.resetTime) {
    requests.set(key, { count: 1, resetTime: now + windowMs });
    return true;
  }

  if (entry.count >= max) {
    return false;
  }

  entry.count++;
  return true;
}

// Cleanup expired entries every 5 minutes to prevent memory leak
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of requests) {
      if (now > entry.resetTime) {
        requests.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}
