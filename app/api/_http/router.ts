import type { NextRequest, NextResponse } from "next/server";
import { AppError, TooManyRequestsError } from "@/app/api/_http/errors";
import {
  API_RATE_LIMIT_POLICIES,
  applyRateLimitHeaders,
  type RouteRateLimitConfig,
} from "@/app/api/_http/rate-limit";
import { fail } from "@/app/api/_http/response";
import {
  consumeRateLimit,
  formatRetryAfterId,
  getClientIp,
} from "@/lib/rate-limit";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiContext {
  request: NextRequest;
  params: Record<string, string>;
  searchParams: URLSearchParams;
}

export type ApiHandler = (
  ctx: ApiContext
) => Promise<NextResponse | Response> | NextResponse | Response;

export interface ApiRoute {
  method: HttpMethod;
  path: `/${string}`;
  handler: ApiHandler;
  /** Konfigurasi rate limit khusus route; set `false` untuk mengecualikan (mis. /health) */
  rateLimit?: RouteRateLimitConfig | false;
}

function normalizeSegments(path: string): string[] {
  return path
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function matchPath(
  pattern: string,
  actualSegments: string[]
): Record<string, string> | null {
  const patternSegments = normalizeSegments(pattern);

  if (patternSegments.length !== actualSegments.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let i = 0; i < patternSegments.length; i++) {
    const expected = patternSegments[i]!;
    const actual = actualSegments[i]!;

    if (expected.startsWith(":")) {
      params[expected.slice(1)] = decodeURIComponent(actual);
    } else if (expected !== actual) {
      return null;
    }
  }

  return params;
}

export async function dispatchApiRequest(
  routes: readonly ApiRoute[],
  request: NextRequest,
  routeSegments: string[] = []
): Promise<NextResponse | Response> {
  const method = request.method.toUpperCase() as HttpMethod;
  const allowedMethods = new Set<HttpMethod>();

  for (const route of routes) {
    const params = matchPath(route.path, routeSegments);
    if (!params) continue;

    if (route.method === method) {
      let rateResult: ReturnType<typeof consumeRateLimit> | null = null;

      if (route.rateLimit !== false) {
        const policy: RouteRateLimitConfig =
          route.rateLimit ??
          (method === "GET"
            ? API_RATE_LIMIT_POLICIES.READ
            : API_RATE_LIMIT_POLICIES.WRITE);
        const clientIp = getClientIp(request.headers);
        const bucketPrefix = policy.keyPrefix ?? `api:${method.toLowerCase()}`;

        rateResult = consumeRateLimit({
          key: `${bucketPrefix}:${clientIp}`,
          limit: policy.limit,
          windowMs: policy.windowMs,
        });

        if (!rateResult.allowed) {
          const response = fail(
            `Terlalu banyak permintaan. Coba lagi dalam ${formatRetryAfterId(rateResult.retryAfterSec)}.`,
            429,
            "TOO_MANY_REQUESTS",
            { retryAfterSec: rateResult.retryAfterSec }
          );
          applyRateLimitHeaders(response, rateResult);
          return response;
        }
      }

      try {
        const response = await route.handler({
          request,
          params,
          searchParams: request.nextUrl.searchParams,
        });
        if (rateResult) {
          applyRateLimitHeaders(response, rateResult);
        }
        return response;
      } catch (error) {
        if (error instanceof AppError) {
          const response = fail(
            error.message,
            error.statusCode,
            error.code,
            error.details
          );
          if (rateResult) {
            applyRateLimitHeaders(response, rateResult);
          }
          if (error instanceof TooManyRequestsError) {
            response.headers.set("Retry-After", String(error.retryAfterSec));
          }
          return response;
        }

        console.error(`[API ${method} /${routeSegments.join("/")}]`, error);
        return fail("Internal server error.", 500, "INTERNAL_ERROR");
      }
    }

    allowedMethods.add(route.method);
  }

  if (allowedMethods.size > 0) {
    const response = fail(
      `Method ${method} not allowed for /api/${routeSegments.join("/")}`,
      405,
      "METHOD_NOT_ALLOWED"
    );
    response.headers.set("Allow", Array.from(allowedMethods).join(", "));
    return response;
  }

  return fail(
    `Endpoint /api/${routeSegments.join("/")} not found.`,
    404,
    "NOT_FOUND"
  );
}
