import { requireApiPermission } from "@/app/api/_http/auth";
import {
  paginateItems,
  parsePaginationParams,
} from "@/app/api/_http/pagination";
import { ok, okPaginated } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { permissionService } from "@/app/api/permissions/service/permission.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const permissionController = {
  async list({ request, searchParams }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.ROLES_READ);
    const paginationParams = parsePaginationParams(searchParams, 20, 100);
    const result = await permissionService.list();

    if (!paginationParams.isPaginated) {
      return ok(result);
    }

    const { items, pagination } = paginateItems(result.items, paginationParams);
    return okPaginated(items, pagination);
  },
};
