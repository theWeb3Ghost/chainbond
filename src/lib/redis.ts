/**
 * Redis client with graceful in-memory fallback.
 *
 * Production (REDIS_URL set): all state lives in Redis, safe for
 * multi-instance deployments (Vercel/Fly/Render clusters).
 *
 * Development (no REDIS_URL): bounded in-memory Map so local dev works
 * with zero infra. NOT safe for production scale - logs a warning once.
 */
import type Redis from "ioredis";

type Entry = { value: string; expiresAt: number };

const memory = new Map<string, Entry>();
let warned = false;
let client: Redis | null = null;
let clientFailed = false;

// Bounded memory store: evict expired keys on access, cap total keys.
function memGet(key: string): string | null {
  const e = memory.get(key);
  if (!e) return null;
  if (e.expiresAt && Date.now() > e.expiresAt) {
    memory.delete(key);
    return null;
  }
  return e.value;
}

function memSet(key: string, value: string, ttlSeconds: number) {
  if (memory.size > 50_000) {
    // Evict expired entries first
    const now = Date.now();
    for (const [k, v] of memory) if (v.expiresAt && now > v.expiresAt) memory.delete(k);
    if (memory.size > 50_000) memory.clear(); // hard cap reached
  }
  memory.set(key, { value, expiresAt: ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : 0 });
}

export function getRedis(): Redis | null {
  if (clientFailed || !process.env.REDIS_URL) return null;
  if (client) return client;
  try {
    // Lazy require keeps dev builds working without redis running
    const IORedis = require("ioredis") as typeof import("ioredis").default;
    client = new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 200, 1000)),
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    client.on("error", () => {
      clientFailed = true;
    });
    client.connect().catch(() => {
      clientFailed = true;
    });
  } catch {
    clientFailed = true;
  }
  if (clientFailed) client = null;
  return client;
}

export async function cacheGet(key: string): Promise<string | null> {
  const r = getRedis();
  if (r) {
    try {
      return await r.get(key);
    } catch {
      /* fall through to memory */
    }
  }
  return memGet(key);
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  const r = getRedis();
  if (r) {
    try {
      await r.set(key, value, "EX", ttlSeconds);
      return;
    } catch {
      /* fall through */
    }
  }
  memSet(key, value, ttlSeconds);
}

export async function cacheDel(key: string): Promise<void> {
  const r = getRedis();
  if (r) {
    try {
      await r.del(key);
    } catch {
      /* ignore */
    }
  }
  memory.delete(key);
}

export async function cacheIncr(key: string, ttlSeconds: number): Promise<number> {
  const r = getRedis();
  if (r) {
    try {
      const n = await r.incr(key);
      if (n === 1) await r.expire(key, ttlSeconds);
      return n;
    } catch {
      /* fall through */
    }
  }
  const cur = Number(memGet(key) ?? 0) + 1;
  memSet(key, String(cur), ttlSeconds);
  return cur;
}

export async function redisHealthy(): Promise<boolean> {
  const r = getRedis();
  if (!r) return false;
  try {
    const pong = await r.ping();
    return pong === "PONG";
  } catch {
    return false;
  }
}

export function usingRedis(): boolean {
  return !!process.env.REDIS_URL && !clientFailed;
}

if (!process.env.REDIS_URL && !warned && process.env.NODE_ENV === "production") {
  warned = true;
  console.warn("[chainbond] REDIS_URL not set - using in-memory store. Set REDIS_URL in production.");
}
