import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toUserDto,
  type CreateUserPayload,
  type UpdateUserPayload,
  type UserDto,
} from "@/app/api/users/payload/user.payload";
import { userRepository } from "@/app/api/users/repository/user.repository";
import { hashPassword } from "@/lib/auth/password";
import {
  DEFAULT_ROLE_CODES,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import type { UserAccess } from "@/lib/auth/rbac";

async function resolveAndValidateRoleIds(
  requestedRoleIds: number[] | undefined,
  actor: UserAccess,
  fallbackToEmployee: boolean
): Promise<number[]> {
  const allRoles = await userRepository.findAllRoles();
  const roleById = new Map(allRoles.map((r) => [r.id, r]));

  let uniqueIds: number[];

  if (requestedRoleIds === undefined) {
    if (!fallbackToEmployee) {
      return [];
    }
    const employeeRole = allRoles.find(
      (r) => r.code === DEFAULT_ROLE_CODES.EMPLOYEE
    );
    uniqueIds = employeeRole ? [employeeRole.id] : [];
  } else {
    uniqueIds = Array.from(new Set(requestedRoleIds));
  }

  for (const roleId of uniqueIds) {
    const role = roleById.get(roleId);
    if (!role) {
      throw new BadRequestError(`Role dengan id ${roleId} tidak ditemukan.`);
    }
    if (role.code === SUPERADMIN_ROLE_CODE && !actor.isSuperadmin) {
      throw new ForbiddenError(
        "Hanya SUPERADMIN yang dapat menetapkan role superadmin."
      );
    }
  }

  return uniqueIds;
}

export const userService = {
  async list(): Promise<UserDto[]> {
    const users = await userRepository.findAll();
    return users.map(toUserDto);
  },

  async getById(id: number): Promise<UserDto> {
    const user = await userRepository.findById(id);
    if (!user) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    return toUserDto(user);
  },

  async create(
    payload: CreateUserPayload,
    actor: UserAccess
  ): Promise<UserDto> {
    const existing = await userRepository.findByEmail(payload.email);
    if (existing) {
      throw new ConflictError("Email sudah terdaftar.");
    }

    if (payload.username) {
      const existingUsername = await userRepository.findByUsername(
        payload.username
      );
      if (existingUsername) {
        throw new ConflictError("Username sudah digunakan.");
      }
    }

    const roleIds = await resolveAndValidateRoleIds(
      payload.roleIds,
      actor,
      true
    );
    const passwordHash = await hashPassword(payload.password);

    const created = await userRepository.create({
      email: payload.email,
      username: payload.username ?? null,
      name: payload.name ?? null,
      passwordHash,
      isActive: payload.isActive,
      roleIds,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat data user yang baru dibuat.");
    }

    return toUserDto(created);
  },

  async update(
    id: number,
    payload: UpdateUserPayload,
    actor: UserAccess
  ): Promise<UserDto> {
    const current = await userRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    const targetIsSuperadmin = current.roles.some(
      (ur) => ur.role?.code === SUPERADMIN_ROLE_CODE
    );
    if (targetIsSuperadmin && !actor.isSuperadmin) {
      throw new ForbiddenError("Hanya SUPERADMIN yang dapat mengubah akun ini.");
    }

    if (
      payload.email &&
      payload.email.toLowerCase() !== current.email.toLowerCase()
    ) {
      const existing = await userRepository.findByEmail(payload.email);
      if (existing) {
        throw new ConflictError("Email sudah digunakan oleh user lain.");
      }
    }

    if (
      payload.username &&
      payload.username !== current.username
    ) {
      const existingUsername = await userRepository.findByUsername(
        payload.username
      );
      if (existingUsername) {
        throw new ConflictError("Username sudah digunakan oleh user lain.");
      }
    }

    if (id === actor.userId && payload.isActive === false) {
      throw new BadRequestError("Tidak dapat menonaktifkan akun sendiri.");
    }

    const roleIds =
      payload.roleIds !== undefined
        ? await resolveAndValidateRoleIds(payload.roleIds, actor, false)
        : undefined;

    if (id === actor.userId && actor.isSuperadmin && roleIds !== undefined) {
      const allRoles = await userRepository.findAllRoles();
      const superadminRole = allRoles.find(
        (r) => r.code === SUPERADMIN_ROLE_CODE
      );
      if (superadminRole && !roleIds.includes(superadminRole.id)) {
        throw new BadRequestError(
          "Tidak dapat mencabut role superadmin dari akun sendiri."
        );
      }
    }

    const passwordHash = payload.password
      ? await hashPassword(payload.password)
      : undefined;

    const updated = await userRepository.update(id, {
      email: payload.email,
      username: payload.username,
      name: payload.name,
      passwordHash,
      isActive: payload.isActive,
      roleIds,
    });

    if (!updated) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    return toUserDto(updated);
  },

  async assignRoles(
    id: number,
    roleIds: number[],
    actor: UserAccess
  ): Promise<UserDto> {
    const current = await userRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    const targetIsSuperadmin = current.roles.some(
      (ur) => ur.role?.code === SUPERADMIN_ROLE_CODE
    );
    if (targetIsSuperadmin && !actor.isSuperadmin) {
      throw new ForbiddenError(
        "Hanya SUPERADMIN yang dapat mengubah role akun superadmin."
      );
    }

    const validRoleIds = await resolveAndValidateRoleIds(roleIds, actor, false);

    if (id === actor.userId && actor.isSuperadmin) {
      const allRoles = await userRepository.findAllRoles();
      const superadminRole = allRoles.find(
        (r) => r.code === SUPERADMIN_ROLE_CODE
      );
      if (superadminRole && !validRoleIds.includes(superadminRole.id)) {
        throw new BadRequestError(
          "Tidak dapat mencabut role superadmin dari akun sendiri."
        );
      }
    }

    const updated = await userRepository.replaceRoles(id, validRoleIds);
    if (!updated) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    return toUserDto(updated);
  },

  async remove(id: number, actor: UserAccess): Promise<void> {
    if (id === actor.userId) {
      throw new BadRequestError("Tidak dapat menghapus akun sendiri.");
    }

    const current = await userRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    const targetIsSuperadmin = current.roles.some(
      (ur) => ur.role?.code === SUPERADMIN_ROLE_CODE
    );
    if (targetIsSuperadmin && !actor.isSuperadmin) {
      throw new ForbiddenError(
        "Hanya SUPERADMIN yang dapat menghapus akun superadmin."
      );
    }

    await userRepository.remove(id);
  },
};
