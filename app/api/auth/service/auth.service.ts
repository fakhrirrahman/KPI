import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from "@/app/api/_http/errors";
import {
  toAuthUserDto,
  type AuthUserDto,
  type LoginPayload,
  type RegisterPayload,
} from "@/app/api/auth/payload/auth.payload";
import { authRepository } from "@/app/api/auth/repository/auth.repository";
import { signSessionToken } from "@/lib/auth/jwt";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { DEFAULT_ROLE_CODES } from "@/lib/auth/permissions";
import { getUserAccess, type UserAccess } from "@/lib/auth/rbac";

export const authService = {
  async login(
    payload: LoginPayload
  ): Promise<{ user: AuthUserDto; token: string }> {
    const user = await authRepository.findByEmail(payload.email);
    if (!user) {
      throw new UnauthorizedError("Email atau password salah.");
    }

    if (!user.isActive) {
      throw new ForbiddenError("Akun kamu sedang dinonaktifkan.");
    }

    const isValid = await verifyPassword(payload.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError("Email atau password salah.");
    }

    const access = await getUserAccess(user.id);
    if (!access) {
      throw new UnauthorizedError("Akun tidak ditemukan.");
    }

    const token = await signSessionToken({
      userId: access.userId,
      email: access.email,
      name: access.name,
      roles: access.roleCodes,
    });

    return {
      user: toAuthUserDto(access),
      token,
    };
  },

  async register(
    payload: RegisterPayload
  ): Promise<{ user: AuthUserDto; token: string }> {
    const existing = await authRepository.findByEmail(payload.email);
    if (existing) {
      throw new ConflictError("Email sudah terdaftar.");
    }

    const defaultRole = await authRepository.findRoleByCode(
      DEFAULT_ROLE_CODES.EMPLOYEE
    );
    const passwordHash = await hashPassword(payload.password);

    const created = await authRepository.createUser({
      email: payload.email,
      name: payload.name,
      passwordHash,
      roleId: defaultRole?.id,
    });

    const access = await getUserAccess(created.id);
    if (!access) {
      throw new UnauthorizedError("Gagal memuat sesi akun baru.");
    }

    const token = await signSessionToken({
      userId: access.userId,
      email: access.email,
      name: access.name,
      roles: access.roleCodes,
    });

    return {
      user: toAuthUserDto(access),
      token,
    };
  },

  me(access: UserAccess): AuthUserDto {
    return toAuthUserDto(access);
  },
};
