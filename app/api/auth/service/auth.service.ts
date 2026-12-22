import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/app/api/_http/errors";
import {
  toAuthUserDto,
  type AuthUserDto,
  type ChangePasswordPayload,
  type LoginPayload,
  type UpdateProfilePayload,
} from "@/app/api/auth/payload/auth.payload";
import { authRepository } from "@/app/api/auth/repository/auth.repository";
import { recordAuditLog, type AuditRequestMeta } from "@/lib/audit/logger";
import { signSessionToken } from "@/lib/auth/jwt";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getUserAccess, type UserAccess } from "@/lib/auth/rbac";
import {
  CACHE_TAGS,
  invalidateCacheTags,
  userAccessTag,
} from "@/lib/cache/tags";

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

  async changePassword(
    access: UserAccess,
    payload: ChangePasswordPayload,
    meta?: AuditRequestMeta
  ): Promise<{ changed: true }> {
    const user = await authRepository.findById(access.userId);
    if (!user) {
      throw new NotFoundError("Akun tidak ditemukan.");
    }

    if (!user.isActive) {
      throw new ForbiddenError("Akun kamu sedang dinonaktifkan.");
    }

    const isValid = await verifyPassword(
      payload.currentPassword,
      user.passwordHash
    );
    if (!isValid) {
      throw new BadRequestError("Password saat ini tidak sesuai.");
    }

    const nextHash = await hashPassword(payload.newPassword);
    await authRepository.updatePasswordHash(user.id, nextHash);

    await recordAuditLog({
      actor: access,
      action: "CHANGE_PASSWORD",
      entityType: "User",
      entityId: user.id,
      reason: "Pengguna mengganti password akun sendiri.",
      meta,
    });

    invalidateCacheTags(userAccessTag(user.id));
    return { changed: true };
  },

  async updateProfile(
    access: UserAccess,
    payload: UpdateProfilePayload,
    meta?: AuditRequestMeta
  ): Promise<{
    profile: {
      name: string;
      email: string;
      username: string | null;
      nik: string | null;
    };
    token: string;
  }> {
    const user = await authRepository.findById(access.userId);
    if (!user) {
      throw new NotFoundError("Akun tidak ditemukan.");
    }
    if (!user.isActive) {
      throw new ForbiddenError("Akun kamu sedang dinonaktifkan.");
    }

    const nextName = payload.name.trim();
    const nextEmail = payload.email.trim().toLowerCase();
    const nextUsername =
      payload.username !== undefined ? payload.username : user.username;
    const nextNik = payload.nik !== undefined ? payload.nik : user.nik;

    if (nextEmail !== user.email.toLowerCase()) {
      const existingEmail = await authRepository.findByEmail(nextEmail);
      if (existingEmail && existingEmail.id !== user.id) {
        throw new ConflictError("Email sudah digunakan oleh pengguna lain.");
      }
    }

    if (nextUsername && nextUsername !== user.username) {
      const existingUsername =
        await authRepository.findByUsername(nextUsername);
      if (existingUsername && existingUsername.id !== user.id) {
        throw new ConflictError("Username sudah digunakan oleh pengguna lain.");
      }
    }

    if (nextNik && nextNik !== user.nik) {
      const existingNik = await authRepository.findByNik(nextNik);
      if (existingNik && existingNik.id !== user.id) {
        throw new ConflictError("NIK sudah digunakan oleh pengguna lain.");
      }
    }

    const changed =
      nextName !== (user.name ?? "") ||
      nextEmail !== user.email.toLowerCase() ||
      nextUsername !== user.username ||
      nextNik !== user.nik;

    if (changed) {
      await authRepository.updateProfile(user.id, {
        name: nextName,
        email: nextEmail,
        username: nextUsername,
        nik: nextNik,
      });

      await recordAuditLog({
        actor: access,
        action: "UPDATE",
        entityType: "User",
        entityId: user.id,
        oldValues: {
          name: user.name,
          email: user.email,
          username: user.username,
          nik: user.nik,
        },
        newValues: {
          name: nextName,
          email: nextEmail,
          username: nextUsername,
          nik: nextNik,
        },
        reason: "Pengguna memperbarui data profil sendiri.",
        meta,
      });

      invalidateCacheTags(
        CACHE_TAGS.USER_ACCESS,
        userAccessTag(user.id),
        CACHE_TAGS.PERSONNEL
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      email: nextEmail,
      name: nextName,
      roles: access.roleCodes,
    });

    return {
      profile: {
        name: nextName,
        email: nextEmail,
        username: nextUsername,
        nik: nextNik,
      },
      token,
    };
  },
};
