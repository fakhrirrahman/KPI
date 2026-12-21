import type { NextResponse } from "next/server";
import type { RateLimitResult } from "@/lib/rate-limit";

export interface RouteRateLimitConfig {
  /** Maksimum request dalam jendela waktu */
  limit: number;
  /** Durasi jendela waktu (ms) */
  windowMs: number;
  /** Prefix kunci bucket agar tiap kategori endpoint terpisah */
  keyPrefix?: string;
}

const ONE_MINUTE_MS = 60_000;
const FIFTEEN_MINUTES_MS = 15 * 60_000;

export const API_RATE_LIMIT_POLICIES = {
  /** Endpoint GET standar (Dashboard, Scorecard, Audit Log, dll.) */
  READ: {
    limit: 180,
    windowMs: ONE_MINUTE_MS,
    keyPrefix: "api:read",
  },
  /** Endpoint mutasi (POST, PUT, PATCH, DELETE) */
  WRITE: {
    limit: 60,
    windowMs: ONE_MINUTE_MS,
    keyPrefix: "api:write",
  },
  /** Proteksi brute-force per IP pada POST /api/auth/login */
  LOGIN_IP: {
    limit: 15,
    windowMs: FIFTEEN_MINUTES_MS,
    keyPrefix: "auth:login:ip",
  },
  /** Proteksi gagal login berulang per kombinasi IP + akun */
  LOGIN_FAILED_ACCOUNT: {
    limit: 5,
    windowMs: FIFTEEN_MINUTES_MS,
    keyPrefix: "auth:login:fail",
  },
} as const satisfies Record<string, RouteRateLimitConfig>;

export function applyRateLimitHeaders(
  response: NextResponse | Response,
  result: RateLimitResult
): void {
  response.headers.set("X-RateLimit-Limit", String(result.limit));
  response.headers.set("X-RateLimit-Remaining", String(result.remaining));
  response.headers.set("X-RateLimit-Reset", String(result.resetAt));
  if (!result.allowed && result.retryAfterSec > 0) {
    response.headers.set("Retry-After", String(result.retryAfterSec));
  }
}
