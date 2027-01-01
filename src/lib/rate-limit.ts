/**
 * Lightweight sliding-window in-memory rate limiter with bounded memory pruning.
 *
 * NOTE: In multi-instance or serverless production deployments, pair this with a
 * shared edge/Redis rate limiter (e.g., Upstash Redis or Cloudflare Rate Limiting)
 * because in-memory counters apply per instance only.
 */

interface BucketEntry {
  timestamps: number[];
}

const MAX_BUCKETS = 10_000;

declare global {
  // eslint-disable-next-line no-var
  var __prepnx_rate_limit_store: Map<string, BucketEntry> | undefined;
}

function getStore(): Map<string, BucketEntry> {
  if (!globalThis.__prepnx_rate_limit_store) {
    globalThis.__prepnx_rate_limit_store = new Map<string, BucketEntry>();
  }
  return globalThis.__prepnx_rate_limit_store;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  const store = getStore();
  const now = params.now ?? Date.now();
  const cutoff = now - params.windowMs;

  // Bounded eviction when map grows large
  if (store.size > MAX_BUCKETS) {
    for (const [k, entry] of store) {
      if (entry.timestamps.length === 0 || entry.timestamps[entry.timestamps.length - 1] <= cutoff) {
        store.delete(k);
      }
      if (store.size <= MAX_BUCKETS * 0.8) break;
    }
  }

  const entry = store.get(params.key) || { timestamps: [] };
  const active = entry.timestamps.filter((t) => t > cutoff);

  if (active.length >= params.maxRequests) {
    const oldest = active[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + params.windowMs - now) / 1000));
    store.set(params.key, { timestamps: active });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  active.push(now);
  store.set(params.key, { timestamps: active });
  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - active.length),
    retryAfterSeconds: 0,
  };
}
