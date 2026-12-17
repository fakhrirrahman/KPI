import { db } from "@/lib/db/prisma";

export interface AuditLogQueryFilter {
  periodId?: number;
  unitId?: number;
  userId?: number;
  entityType?: string;
  action?: string;
}

function buildFilteredQuery(filters: AuditLogQueryFilter) {
  let query = db.orm.public.AuditLog;

  if (filters.periodId !== undefined) {
    query = query.where({ periodId: filters.periodId });
  }
  if (filters.unitId !== undefined) {
    query = query.where({ unitId: filters.unitId });
  }
  if (filters.userId !== undefined) {
    query = query.where({ userId: filters.userId });
  }
  if (filters.entityType) {
    query = query.where({ entityType: filters.entityType });
  }
  if (filters.action) {
    query = query.where({ action: filters.action.toUpperCase() });
  }

  return query;
}

export const auditLogRepository = {
  async findAll(filters: AuditLogQueryFilter = {}, limit?: number) {
    const ordered = buildFilteredQuery(filters).orderBy((log) => log.id.desc());
    if (limit !== undefined) {
      return ordered.limit(limit).all();
    }
    return ordered.all();
  },

  async findPaginated(
    filters: AuditLogQueryFilter,
    page: number,
    pageSize: number
  ) {
    const baseQuery = buildFilteredQuery(filters);
    const [{ total }, rows] = await Promise.all([
      baseQuery.aggregate((agg) => ({ total: agg.count() })),
      baseQuery
        .orderBy((log) => log.id.desc())
        .limit(pageSize)
        .offset((page - 1) * pageSize)
        .all(),
    ]);

    return { rows, total: Number(total ?? 0) };
  },
};
