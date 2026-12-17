import type { PaginationMeta } from "@/app/api/_http/pagination";
import {
  toAuditLogDto,
  type AuditLogDto,
} from "@/app/api/audit-logs/payload/audit-log.payload";
import { auditLogRepository } from "@/app/api/audit-logs/repository/audit-log.repository";

export interface AuditLogFilter {
  periodId?: number;
  unitId?: number;
  userId?: number;
  entityType?: string;
  action?: string;
  limit?: number;
}

export const auditLogService = {
  async list(filters: AuditLogFilter = {}): Promise<AuditLogDto[]> {
    const safeLimit =
      filters.limit !== undefined
        ? Math.min(Math.max(filters.limit, 1), 500)
        : undefined;

    const rows = await auditLogRepository.findAll(
      {
        periodId: filters.periodId,
        unitId: filters.unitId,
        userId: filters.userId,
        entityType: filters.entityType,
        action: filters.action,
      },
      safeLimit
    );

    return rows.map(toAuditLogDto);
  },

  async listPaginated(
    filters: AuditLogFilter,
    page: number,
    pageSize: number
  ): Promise<{ items: AuditLogDto[]; pagination: PaginationMeta }> {
    const safePageSize = Math.min(Math.max(pageSize, 1), 100);
    const safePage = Math.max(page, 1);

    const { rows, total } = await auditLogRepository.findPaginated(
      {
        periodId: filters.periodId,
        unitId: filters.unitId,
        userId: filters.userId,
        entityType: filters.entityType,
        action: filters.action,
      },
      safePage,
      safePageSize
    );

    const totalPages = Math.max(1, Math.ceil(total / safePageSize));
    const clampedPage = Math.min(safePage, totalPages);

    if (clampedPage !== safePage && total > 0) {
      const retry = await auditLogRepository.findPaginated(
        {
          periodId: filters.periodId,
          unitId: filters.unitId,
          userId: filters.userId,
          entityType: filters.entityType,
          action: filters.action,
        },
        clampedPage,
        safePageSize
      );
      return {
        items: retry.rows.map(toAuditLogDto),
        pagination: {
          page: clampedPage,
          pageSize: safePageSize,
          total,
          totalPages,
          hasNext: clampedPage < totalPages,
          hasPrev: clampedPage > 1,
        },
      };
    }

    return {
      items: rows.map(toAuditLogDto),
      pagination: {
        page: clampedPage,
        pageSize: safePageSize,
        total,
        totalPages,
        hasNext: clampedPage < totalPages,
        hasPrev: clampedPage > 1,
      },
    };
  },
};
