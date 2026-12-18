import { createClient } from "redis";

const globalForRedis = globalThis as typeof globalThis & {
  __redis?: ReturnType<typeof createClient>;
};

function getRedisClient() {
  const url = process.env.REDIS_URL;
  if (!url) return null;

  if (globalForRedis.__redis) return globalForRedis.__redis;

  const client = createClient({ url });
  client.on("error", (err) => console.error("[redis] error:", err));
  client.connect().catch((err) => console.error("[redis] connect failed:", err));
  globalForRedis.__redis = client;
  return client;
}


/* ── In-process fallback ──────────────────────────────────────────────────
   Correct per instance, not across instances: with N serverless instances an
   attacker gets N × max attempts. That is still bounded and vastly better than
   unlimited, and it needs no infrastructure. */
type Bucket = { hits: number[]; };
const buckets = new Map<string, Bucket>();

function memoryRateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const windowStart = now - windowMs;
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { hits: [] };
    buckets.set(key, bucket);
  }
  bucket.hits = bucket.hits.filter((t) => t > windowStart);
  const allowed = bucket.hits.length < max;
  if (allowed) bucket.hits.push(now);
  const remaining = Math.max(0, max - bucket.hits.length);
  const resetMs = bucket.hits.length ? bucket.hits[0] + windowMs - now : windowMs;
  // keep the map from growing without bound
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) {
      if (b.hits.every((t) => t <= windowStart)) buckets.delete(k);
    }
  }
  return { allowed, remaining, resetMs: Math.max(0, resetMs) };
}

export async function rateLimit(
  key: string,
  max: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
  const redis = getRedisClient();
  if (!redis) {
    // No Redis configured. Failing open here meant unlimited password guesses:
    // fifteen wrong logins produced fifteen 401s and never a 429. Fall back to a
    // per-instance sliding window so brute force is still bounded.
    return memoryRateLimit(key, max, windowMs);
  }

  const now = Date.now();
  const windowStart = now - windowMs;
  const redisKey = `ratelimit:${key}`;

  // Remove expired entries, add current, count, set expiry
  const multi = redis.multi();
  multi.zRemRangeByScore(redisKey, 0, windowStart);
  multi.zAdd(redisKey, { score: now, value: `${now}:${Math.random()}` });
  multi.zCard(redisKey);
  multi.pExpire(redisKey, windowMs);
  const results = await multi.exec();

  const count = results[2] as number;
  const allowed = count <= max;
  const remaining = Math.max(0, max - count);

  return { allowed, remaining, resetMs: windowMs };
}

export function getClientIp(request: Request): string {
  // Vercel / Cloudflare / standard headers
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp;
  return "unknown";
}