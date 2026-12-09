import {
  toPermissionDto,
  type PermissionDto,
  type PermissionGroupDto,
} from "@/app/api/permissions/payload/permission.payload";
import { permissionRepository } from "@/app/api/permissions/repository/permission.repository";

export const permissionService = {
  async list(): Promise<{
    items: PermissionDto[];
    groups: PermissionGroupDto[];
  }> {
    const rows = await permissionRepository.findAll();
    const items = rows
      .map(toPermissionDto)
      .sort((a, b) => a.code.localeCompare(b.code));

    const groupMap = new Map<string, PermissionDto[]>();
    for (const perm of items) {
      const list = groupMap.get(perm.resource) ?? [];
      list.push(perm);
      groupMap.set(perm.resource, list);
    }

    const groups: PermissionGroupDto[] = Array.from(groupMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([resource, permissions]) => ({
        resource,
        permissions,
      }));

    return { items, groups };
  },
};
