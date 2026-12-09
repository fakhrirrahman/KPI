import { requireApiPermission } from "@/app/api/_http/auth";
import {
  created,
  noContent,
  ok,
  parseJsonBody,
  parsePositiveIntParam,
} from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import {
  createRolePayloadSchema,
  syncRolePermissionsPayloadSchema,
  updateRolePayloadSchema,
} from "@/app/api/roles/payload/role.payload";
import { roleService } from "@/app/api/roles/service/role.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const roleController = {
  async list({ request }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_READ);
    const roles = await roleService.list();
    return ok(roles);
  },

  async getById({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_READ);
    const id = parsePositiveIntParam(params.id, "id");
    const role = await roleService.getById(id);
    return ok(role);
  },

  async create({ request }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_CREATE);
    const payload = await parseJsonBody(request, createRolePayloadSchema);
    const role = await roleService.create(payload);
    return created(role, "Role berhasil dibuat.");
  },

  async update({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_UPDATE);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updateRolePayloadSchema);
    const role = await roleService.update(id, payload);
    return ok(role, "Role berhasil diperbarui.");
  },

  async syncPermissions({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_UPDATE);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      syncRolePermissionsPayloadSchema
    );
    const role = await roleService.syncPermissions(id, payload.permissionIds);
    return ok(role, "Permission role berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_DELETE);
    const id = parsePositiveIntParam(params.id, "id");
    await roleService.remove(id);
    return noContent();
  },
};
