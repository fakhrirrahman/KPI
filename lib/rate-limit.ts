export interface RateLimitOptions {
  /** Kunci unik bucket, misalnya "login:127.0.0.1" atau "api:write:10.0.0.5" */
  key: string;
  /** Jumlah maksimum request dalam 1 jendela waktu */
  limit: number;
  /** Durasi jendela waktu dalam milidetik */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Unix timestamp (detik) saat jendela rate limit di-reset */
  resetAt: number;
  /** Jumlah detik tunggu sebelum request berikutnya diizinkan */
  retryAfterSec: number;
}

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

interface RateLimitStore {
  buckets: Map<string, BucketEntry>;
  lastPrunedAt: number;
}

const MAX_BUCKETS = 10_000;
const PRUNE_INTERVAL_MS = 60_000;

const globalForRateLimit = globalThis as typeof globalThis & {
  __nsocRateLimitStore?: RateLimitStore;
};

function getStore(): RateLimitStore {
  if (!globalForRateLimit.__nsocRateLimitStore) {
    globalForRateLimit.__nsocRateLimitStore = {
      buckets: new Map<string, BucketEntry>(),
      lastPrunedAt: Date.now(),
    };
  }
  return globalForRateLimit.__nsocRateLimitStore;
}

function pruneExpiredBuckets(store: RateLimitStore, now: number) {
  if (
    now - store.lastPrunedAt < PRUNE_INTERVAL_MS &&
    store.buckets.size < MAX_BUCKETS
  ) {
    return;
  }

  for (const [key, entry] of store.buckets.entries()) {
    if (entry.expiresAt <= now || entry.timestamps.length === 0) {
      store.buckets.delete(key);
    }
  }

  // Jika masih melebihi batas maksimum, buang bucket paling lama
  if (store.buckets.size >= MAX_BUCKETS) {
    const excess = store.buckets.size - Math.floor(MAX_BUCKETS * 0.8);
    let removed = 0;
    for (const key of store.buckets.keys()) {
      store.buckets.delete(key);
      removed++;
      if (removed >= excess) break;
    }
  }

  store.lastPrunedAt = now;
}

/**
 * Mengambil satu slot pada sliding-window rate limiter.
 */
export function consumeRateLimit(options: RateLimitOptions): RateLimitResult {
  const { key, limit, windowMs } = options;
  const now = Date.now();
  const windowStart = now - windowMs;
  const store = getStore();

  pruneExpiredBuckets(store, now);

  const existing = store.buckets.get(key);
  const timestamps = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (timestamps.length >= limit) {
    const oldestInWindow = timestamps[0] ?? now;
    const resetMs = oldestInWindow + windowMs;
    const retryAfterSec = Math.max(1, Math.ceil((resetMs - now) / 1000));

    store.buckets.set(key, {
      timestamps,
      expiresAt: resetMs,
    });

    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Math.ceil(resetMs / 1000),
      retryAfterSec,
    };
  }

  timestamps.push(now);
  const oldestInWindow = timestamps[0] ?? now;
  const resetMs = oldestInWindow + windowMs;

  store.buckets.set(key, {
    timestamps,
    expiresAt: now + windowMs,
  });

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt: Math.ceil(resetMs / 1000),
    retryAfterSec: 0,
  };
}

/**
 * Mengecek status bucket tanpa menambah hitungan (berguna sebelum validasi login).
 */
export function peekRateLimit(options: RateLimitOptions): RateLimitResult {
  const { key, limit, windowMs } = options;
  const now = Date.now();
  const windowStart = now - windowMs;
  const store = getStore();

  const existing = store.buckets.get(key);
  const timestamps = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (timestamps.length >= limit) {
    const oldestInWindow = timestamps[0] ?? now;
    const resetMs = oldestInWindow + windowMs;
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Math.ceil(resetMs / 1000),
      retryAfterSec: Math.max(1, Math.ceil((resetMs - now) / 1000)),
    };
  }

  const resetMs = (timestamps[0] ?? now) + windowMs;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - timestamps.length),
    resetAt: Math.ceil(resetMs / 1000),
    retryAfterSec: 0,
  };
}

/**
 * Menghapus bucket tertentu (mis. reset percobaan login gagal setelah login sukses).
 */
export function resetRateLimit(key: string): void {
  const store = getStore();
  store.buckets.delete(key);
}

/**
 * Mengekstrak alamat IP klien dari header proxy standar.
 */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "127.0.0.1";
}

export function formatRetryAfterId(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} detik`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} menit`;
}
