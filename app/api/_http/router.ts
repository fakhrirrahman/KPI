import type { NextRequest, NextResponse } from "next/server";
import { AppError } from "@/app/api/_http/errors";
import { fail } from "@/app/api/_http/response";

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
      try {
        return await route.handler({
          request,
          params,
          searchParams: request.nextUrl.searchParams,
        });
      } catch (error) {
        if (error instanceof AppError) {
          return fail(
            error.message,
            error.statusCode,
            error.code,
            error.details
          );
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
