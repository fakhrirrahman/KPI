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
  assignUserRolesPayloadSchema,
  createUserPayloadSchema,
  updateUserPayloadSchema,
} from "@/app/api/users/payload/user.payload";
import { userService } from "@/app/api/users/service/user.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const userController = {
  async list({ request }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.USERS_READ);
    const users = await userService.list();
    return ok(users);
  },

  async getById({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.USERS_READ);
    const id = parsePositiveIntParam(params.id, "id");
    const user = await userService.getById(id);
    return ok(user);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.USERS_CREATE);
    const payload = await parseJsonBody(request, createUserPayloadSchema);
    const user = await userService.create(payload, actor);
    return created(user, "User berhasil dibuat.");
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.USERS_UPDATE);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updateUserPayloadSchema);
    const user = await userService.update(id, payload, actor);
    return ok(user, "User berhasil diperbarui.");
  },

  async assignRoles({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.USERS_UPDATE);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, assignUserRolesPayloadSchema);
    const user = await userService.assignRoles(id, payload.roleIds, actor);
    return ok(user, "Role user berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.USERS_DELETE);
    const id = parsePositiveIntParam(params.id, "id");
    await userService.remove(id, actor);
    return noContent();
  },
};
