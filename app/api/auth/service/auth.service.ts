import {
  ForbiddenError,
  UnauthorizedError,
} from "@/app/api/_http/errors";
import {
  toAuthUserDto,
  type AuthUserDto,
  type LoginPayload,
} from "@/app/api/auth/payload/auth.payload";
import { authRepository } from "@/app/api/auth/repository/auth.repository";
import { signSessionToken } from "@/lib/auth/jwt";
import { verifyPassword } from "@/lib/auth/password";
import { getUserAccess, type UserAccess } from "@/lib/auth/rbac";
import { invalidateCacheTags, userAccessTag } from "@/lib/cache/tags";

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

    invalidateCacheTags(userAccessTag(user.id));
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

  me(access: UserAccess): AuthUserDto {
    return toAuthUserDto(access);
  },
};
