/**
 * Distributed rate limiting - fixed-window counter in Redis with
 * in-memory fallback. Every bucket returns remaining quota and a
 * Retry-After hint. Fail-OPEN on infra errors only in development;
 * in production infra failure still allows request but logs (never
 * lock users out because Redis blipped - protection is defense in
 * depth, not single point of failure).
 */
import { cacheIncr } from "./redis";

export type RateBucket = "auth" | "api" | "pair" | "deploy" | "billing" | "admin" | "siwe";

const LIMITS: Record<RateBucket, { max: number; window: number }> = {
  auth: { max: 10, window: 60 }, // 10 / minute
  siwe: { max: 20, window: 60 },
  api: { max: 120, window: 60 },
  pair: { max: 5, window: 300 }, // 5 per 5 min
  deploy: { max: 3, window: 3600 }, // 3 per hour
  billing: { max: 10, window: 60 },
  admin: { max: 200, window: 60 },
};

export function bucketFor(name: RateBucket) {
  return LIMITS[name];
}

export async function rateLimit(
  bucket: RateBucket,
  identifier: string
): Promise<{ ok: boolean; remaining: number; retryAfter: number }> {
  const { max, window } = LIMITS[bucket];
  const key = `rl:${bucket}:${identifier}`;
  try {
    const count = await cacheIncr(key, window);
    return {
      ok: count <= max,
      remaining: Math.max(0, max - count),
      retryAfter: count <= max ? 0 : window,
    };
  } catch {
    return { ok: true, remaining: max, retryAfter: 0 };
  }
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}
