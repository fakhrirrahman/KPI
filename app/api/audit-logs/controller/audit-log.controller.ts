import { requireApiPermission } from "@/app/api/_http/auth";
import {
  paginateItems,
  parsePaginationParams,
} from "@/app/api/_http/pagination";
import { okPaginated, parsePositiveIntParam } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { auditLogService } from "@/app/api/audit-logs/service/audit-log.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const auditLogController = {
  async list({ request, searchParams }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.AUDIT_LOG_READ);

    const periodIdParam = searchParams.get("periodId");
    const unitIdParam = searchParams.get("unitId");
    const userIdParam = searchParams.get("userId");
    const limitParam = searchParams.get("limit");
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const logs = await auditLogService.list({
      periodId: periodIdParam
        ? parsePositiveIntParam(periodIdParam, "periodId")
        : undefined,
      unitId: unitIdParam
        ? parsePositiveIntParam(unitIdParam, "unitId")
        : undefined,
      userId: userIdParam
        ? parsePositiveIntParam(userIdParam, "userId")
        : undefined,
      entityType: searchParams.get("entityType") ?? undefined,
      action: searchParams.get("action") ?? undefined,
      limit:
        !paginationParams.isPaginated && limitParam
          ? parsePositiveIntParam(limitParam, "limit")
          : undefined,
    });

    const { items, pagination } = paginateItems(logs, paginationParams);
    return okPaginated(items, pagination);
  },
};
