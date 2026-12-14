import type { NextRequest } from "next/server";
import { ForbiddenError, UnauthorizedError } from "@/app/api/_http/errors";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";
import type { PermissionCode } from "@/lib/auth/permissions";
import {
  canAccessUnit,
  getUserAccess,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type UserAccess,
} from "@/lib/auth/rbac";

export function extractRequestToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  return request.cookies.get(AUTH_COOKIE_NAME)?.value ?? null;
}

export async function requireApiAuth(
  request: NextRequest
): Promise<UserAccess> {
  const token = extractRequestToken(request);
  if (!token) {
    throw new UnauthorizedError("Sesi tidak ditemukan. Silakan login.");
  }

  const session = await verifySessionToken(token);
  if (!session) {
    throw new UnauthorizedError("Token tidak valid atau sudah kedaluwarsa.");
  }

  const access = await getUserAccess(session.userId);
  if (!access) {
    throw new UnauthorizedError("Akun tidak ditemukan.");
  }

  if (!access.isActive) {
    throw new ForbiddenError("Akun kamu sedang dinonaktifkan.");
  }

  return access;
}

export async function requireApiPermission(
  request: NextRequest,
  permission: PermissionCode
): Promise<UserAccess> {
  const access = await requireApiAuth(request);

  if (!hasPermission(access, permission)) {
    throw new ForbiddenError(
      `Akses ditolak. Membutuhkan izin '${permission}'.`
    );
  }

  return access;
}

export async function requireApiAnyPermission(
  request: NextRequest,
  permissions: readonly PermissionCode[]
): Promise<UserAccess> {
  const access = await requireApiAuth(request);

  if (!hasAnyPermission(access, permissions)) {
    throw new ForbiddenError("Kamu tidak memiliki izin untuk aksi ini.");
  }

  return access;
}

export async function requireApiAllPermissions(
  request: NextRequest,
  permissions: readonly PermissionCode[]
): Promise<UserAccess> {
  const access = await requireApiAuth(request);

  if (!hasAllPermissions(access, permissions)) {
    throw new ForbiddenError("Kamu tidak memiliki seluruh izin yang dibutuhkan.");
  }

  return access;
}

export function requireApiUnitAccess(
  access: UserAccess,
  unitId: number
): void {
  if (!canAccessUnit(access, unitId)) {
    throw new ForbiddenError(
      "Akses ditolak. Kamu tidak memiliki wewenang untuk unit kerja ini."
    );
  }
}
