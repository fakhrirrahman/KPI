import { SignJWT, jwtVerify } from "jose";
import { getJwtEnv } from "@/lib/env";

export const AUTH_COOKIE_NAME = "kpi_session";

export interface SessionPayload {
  userId: number;
  email: string;
  name: string | null;
  roles: string[];
}

function getSecretKey(): Uint8Array {
  const { JWT_SECRET } = getJwtEnv();
  return new TextEncoder().encode(JWT_SECRET);
}

export async function signSessionToken(
  payload: SessionPayload
): Promise<string> {
  const { JWT_EXPIRES_IN } = getJwtEnv();

  return new SignJWT({
    email: payload.email,
    name: payload.name,
    roles: payload.roles,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return null;
    }

    if (typeof payload.email !== "string") {
      return null;
    }

    const name =
      typeof payload.name === "string" || payload.name === null
        ? payload.name
        : null;

    const roles = Array.isArray(payload.roles)
      ? payload.roles.filter((r): r is string => typeof r === "string")
      : [];

    return {
      userId,
      email: payload.email,
      name,
      roles,
    };
  } catch {
    return null;
  }
}
