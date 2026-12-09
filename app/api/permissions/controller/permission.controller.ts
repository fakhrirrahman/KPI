import { requireApiPermission } from "@/app/api/_http/auth";
import { ok } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { permissionService } from "@/app/api/permissions/service/permission.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const permissionController = {
  async list({ request }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_READ);
    const result = await permissionService.list();
    return ok(result);
  },
};
