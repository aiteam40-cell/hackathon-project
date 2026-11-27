const g = globalThis as unknown as { __resqRl?: Map<string, number[]> };
const hits: Map<string, number[]> = (g.__resqRl ??= new Map());

/** Sliding-window limiter (in-memory; swap for Redis/Upstash when running multiple instances). */
export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now);
  hits.set(key, arr);
  return { ok: true, retryAfterSec: 0 };
}
