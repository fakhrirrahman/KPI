import { requireApiPermission } from "@/app/api/_http/auth";
import { parsePaginationParams } from "@/app/api/_http/pagination";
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
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const { items, pagination } = await auditLogService.listPaginated(
      {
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
      },
      paginationParams.page,
      paginationParams.pageSize
    );

    return okPaginated(items, pagination);
  },
};
