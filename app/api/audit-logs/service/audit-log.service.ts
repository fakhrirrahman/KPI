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
    const all = await auditLogRepository.findAll();

    const filtered = all
      .filter((log) => {
        if (filters.periodId !== undefined && log.periodId !== filters.periodId) {
          return false;
        }
        if (filters.unitId !== undefined && log.unitId !== filters.unitId) {
          return false;
        }
        if (filters.userId !== undefined && log.userId !== filters.userId) {
          return false;
        }
        if (
          filters.entityType &&
          log.entityType.toLowerCase() !== filters.entityType.toLowerCase()
        ) {
          return false;
        }
        if (
          filters.action &&
          log.action.toUpperCase() !== filters.action.toUpperCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.id - a.id);

    if (filters.limit !== undefined) {
      const limit = Math.min(Math.max(filters.limit, 1), 500);
      return filtered.slice(0, limit).map(toAuditLogDto);
    }

    return filtered.map(toAuditLogDto);
  },
};
