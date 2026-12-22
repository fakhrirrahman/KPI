import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toUserDto,
  type AssignUserRolesPayload,
  type CreateUserPayload,
  type RoleAssignmentInput,
  type UpdateUserPayload,
  type UserDto,
} from "@/app/api/users/payload/user.payload";
import {
  userRepository,
  type NormalizedRoleAssignment,
} from "@/app/api/users/repository/user.repository";
import { hashPassword } from "@/lib/auth/password";
import {
  DEFAULT_ROLE_CODES,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import type { UserAccess } from "@/lib/auth/rbac";
import {
  CACHE_TAGS,
  invalidateCacheTags,
  userAccessTag,
} from "@/lib/cache/tags";

async function resolveAndValidateRoleAssignments(
  input: {
    roleIds?: number[];
    roleAssignments?: RoleAssignmentInput[];
  },
  actor: UserAccess,
  fallbackToUnit: boolean
): Promise<NormalizedRoleAssignment[]> {
  const [allRoles, allUnits] = await Promise.all([
    userRepository.findAllRoles(),
    userRepository.findAllUnits(),
  ]);

  const roleById = new Map(allRoles.map((r) => [r.id, r]));
  const unitById = new Map(allUnits.map((u) => [u.id, u]));

  let rawAssignments: NormalizedRoleAssignment[];

  if (input.roleAssignments !== undefined) {
    rawAssignments = input.roleAssignments.map((item) => ({
      roleId: item.roleId,
      unitId: item.unitId ?? null,
    }));
  } else if (input.roleIds !== undefined) {
    rawAssignments = input.roleIds.map((roleId) => ({
      roleId,
      unitId: null,
    }));
  } else if (fallbackToUnit) {
    const stakeholderRole = allRoles.find(
      (r) => r.code === DEFAULT_ROLE_CODES.STAKEHOLDER
    );
    rawAssignments = stakeholderRole
      ? [{ roleId: stakeholderRole.id, unitId: null }]
      : [];
  } else {
    return [];
  }

  const deduped: NormalizedRoleAssignment[] = [];
  const seen = new Set<string>();

  for (const assignment of rawAssignments) {
    const role = roleById.get(assignment.roleId);
    if (!role) {
      throw new BadRequestError(
        `Role dengan id ${assignment.roleId} tidak ditemukan.`
      );
    }

    if (role.code === SUPERADMIN_ROLE_CODE && !actor.isSuperadmin) {
      throw new ForbiddenError(
        "Hanya SUPERADMIN yang dapat menetapkan role superadmin."
      );
    }

    if (assignment.unitId !== null && !unitById.has(assignment.unitId)) {
      throw new BadRequestError(
        `Unit dengan id ${assignment.unitId} tidak ditemukan.`
      );
    }

    if (role.code === DEFAULT_ROLE_CODES.LEADER && assignment.unitId === null) {
      throw new BadRequestError(
        "Role Leader wajib memiliki minimal satu unit kerja."
      );
    }

    const key = `${assignment.roleId}:${assignment.unitId ?? "null"}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(assignment);
    }
  }

  return deduped;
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

    if (payload.nik) {
      const existingNik = await userRepository.findByNik(payload.nik);
      if (existingNik) {
        throw new ConflictError("NIK sudah digunakan oleh pengguna lain.");
      }
    }

    const roleAssignments = await resolveAndValidateRoleAssignments(
      {
        roleIds: payload.roleIds,
        roleAssignments: payload.roleAssignments,
      },
      actor,
      true
    );
    const passwordHash = await hashPassword(payload.password);

    const created = await userRepository.create({
      email: payload.email,
      username: payload.username ?? null,
      nik: payload.nik ?? null,
      name: payload.name ?? null,
      passwordHash,
      isActive: payload.isActive,
      roleAssignments,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat data user yang baru dibuat.");
    }

    invalidateCacheTags(CACHE_TAGS.USER_ACCESS, userAccessTag(created.id));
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

    if (payload.username && payload.username !== current.username) {
      const existingUsername = await userRepository.findByUsername(
        payload.username
      );
      if (existingUsername) {
        throw new ConflictError("Username sudah digunakan oleh user lain.");
      }
    }

    if (payload.nik && payload.nik !== current.nik) {
      const existingNik = await userRepository.findByNik(payload.nik);
      if (existingNik) {
        throw new ConflictError("NIK sudah digunakan oleh user lain.");
      }
    }

    if (id === actor.userId && payload.isActive === false) {
      throw new BadRequestError("Tidak dapat menonaktifkan akun sendiri.");
    }

    const hasRoleChange =
      payload.roleIds !== undefined || payload.roleAssignments !== undefined;

    const roleAssignments = hasRoleChange
      ? await resolveAndValidateRoleAssignments(
          {
            roleIds: payload.roleIds,
            roleAssignments: payload.roleAssignments,
          },
          actor,
          false
        )
      : undefined;

    if (
      id === actor.userId &&
      actor.isSuperadmin &&
      roleAssignments !== undefined
    ) {
      const allRoles = await userRepository.findAllRoles();
      const superadminRole = allRoles.find(
        (r) => r.code === SUPERADMIN_ROLE_CODE
      );
      if (
        superadminRole &&
        !roleAssignments.some((ra) => ra.roleId === superadminRole.id)
      ) {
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
      nik: payload.nik,
      name: payload.name,
      passwordHash,
      isActive: payload.isActive,
      roleAssignments,
    });

    if (!updated) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    invalidateCacheTags(CACHE_TAGS.USER_ACCESS, userAccessTag(id));
    return toUserDto(updated);
  },

  async assignRoles(
    id: number,
    payload: AssignUserRolesPayload,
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

    const validAssignments = await resolveAndValidateRoleAssignments(
      payload,
      actor,
      false
    );

    if (id === actor.userId && actor.isSuperadmin) {
      const allRoles = await userRepository.findAllRoles();
      const superadminRole = allRoles.find(
        (r) => r.code === SUPERADMIN_ROLE_CODE
      );
      if (
        superadminRole &&
        !validAssignments.some((ra) => ra.roleId === superadminRole.id)
      ) {
        throw new BadRequestError(
          "Tidak dapat mencabut role superadmin dari akun sendiri."
        );
      }
    }

    const updated = await userRepository.replaceRoles(id, validAssignments);
    if (!updated) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    invalidateCacheTags(CACHE_TAGS.USER_ACCESS, userAccessTag(id));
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
    invalidateCacheTags(CACHE_TAGS.USER_ACCESS, userAccessTag(id));
  },
};
