import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toRoleDto,
  type CreateRolePayload,
  type RoleDto,
  type UpdateRolePayload,
} from "@/app/api/roles/payload/role.payload";
import { roleRepository } from "@/app/api/roles/repository/role.repository";
import { SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";

async function validatePermissionIds(
  permissionIds: number[]
): Promise<number[]> {
  const uniqueIds = Array.from(new Set(permissionIds));
  if (uniqueIds.length === 0) return [];

  const allPermissions = await roleRepository.findAllPermissions();
  const validSet = new Set(allPermissions.map((p) => p.id));

  for (const id of uniqueIds) {
    if (!validSet.has(id)) {
      throw new BadRequestError(`Permission dengan id ${id} tidak ditemukan.`);
    }
  }

  return uniqueIds;
}

export const roleService = {
  async list(): Promise<RoleDto[]> {
    const roles = await roleRepository.findAll();
    return roles
      .map(toRoleDto)
      .sort((a, b) => Number(b.isSystem) - Number(a.isSystem) || a.id - b.id);
  },

  async getById(id: number): Promise<RoleDto> {
    const role = await roleRepository.findById(id);
    if (!role) {
      throw new NotFoundError(`Role dengan id ${id} tidak ditemukan.`);
    }

    return toRoleDto(role);
  },

  async create(payload: CreateRolePayload): Promise<RoleDto> {
    const existing = await roleRepository.findByCode(payload.code);
    if (existing) {
      throw new ConflictError(`Role dengan kode '${payload.code}' sudah ada.`);
    }

    const permissionIds = await validatePermissionIds(
      payload.permissionIds ?? []
    );

    const created = await roleRepository.create({
      code: payload.code,
      name: payload.name,
      description: payload.description ?? null,
      permissionIds,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat role yang baru dibuat.");
    }

    invalidateCacheTags(CACHE_TAGS.USER_ACCESS);
    return toRoleDto(created);
  },

  async update(id: number, payload: UpdateRolePayload): Promise<RoleDto> {
    const current = await roleRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Role dengan id ${id} tidak ditemukan.`);
    }

    if (
      current.code === SUPERADMIN_ROLE_CODE &&
      payload.permissionIds !== undefined
    ) {
      throw new BadRequestError(
        "Permission role superadmin bersifat penuh dan tidak dapat diubah."
      );
    }

    const permissionIds =
      payload.permissionIds !== undefined
        ? await validatePermissionIds(payload.permissionIds)
        : undefined;

    const updated = await roleRepository.update(id, {
      name: payload.name,
      description: payload.description,
      permissionIds,
    });

    if (!updated) {
      throw new NotFoundError(`Role dengan id ${id} tidak ditemukan.`);
    }

    invalidateCacheTags(CACHE_TAGS.USER_ACCESS);
    return toRoleDto(updated);
  },

  async syncPermissions(
    id: number,
    permissionIds: number[]
  ): Promise<RoleDto> {
    const current = await roleRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Role dengan id ${id} tidak ditemukan.`);
    }

    if (current.code === SUPERADMIN_ROLE_CODE) {
      throw new BadRequestError(
        "Permission role superadmin bersifat penuh dan tidak dapat diubah."
      );
    }

    const validPermissionIds = await validatePermissionIds(permissionIds);
    const updated = await roleRepository.replacePermissions(
      id,
      validPermissionIds
    );

    if (!updated) {
      throw new NotFoundError(`Role dengan id ${id} tidak ditemukan.`);
    }

    invalidateCacheTags(CACHE_TAGS.USER_ACCESS);
    return toRoleDto(updated);
  },

  async remove(id: number): Promise<void> {
    const current = await roleRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Role dengan id ${id} tidak ditemukan.`);
    }

    if (current.isSystem) {
      throw new BadRequestError(
        `Role sistem '${current.code}' tidak dapat dihapus.`
      );
    }

    await roleRepository.remove(id);
    invalidateCacheTags(CACHE_TAGS.USER_ACCESS);
  },
};
