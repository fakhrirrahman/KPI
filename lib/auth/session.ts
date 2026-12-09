import { cache } from "react";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/auth/jwt";

const DEFAULT_COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function setAuthCookieOnResponse(
  response: NextResponse,
  token: string,
  maxAge = DEFAULT_COOKIE_MAX_AGE
): NextResponse {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });

  return response;
}

export function clearAuthCookieOnResponse(
  response: NextResponse
): NextResponse {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return response;
}

export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  return verifySessionToken(token);
});
