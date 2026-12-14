export interface AuditLogDto {
  id: number;
  occurredAt: string;
  userId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  unitId: number | null;
  periodId: number | null;
  oldValues: unknown;
  newValues: unknown;
  changedFields: unknown;
  reason: string | null;
  ipAddress: string | null;
  requestId: string | null;
  userAgent: string | null;
}

export function toAuditLogDto(row: {
  id: number;
  occurredAt: Date | { toString(): string };
  userId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  unitId: number | null;
  periodId: number | null;
  oldValues: unknown;
  newValues: unknown;
  changedFields: unknown;
  reason: string | null;
  ipAddress: string | null;
  requestId: string | null;
  userAgent: string | null;
}): AuditLogDto {
  return {
    id: row.id,
    occurredAt:
      row.occurredAt instanceof Date
        ? row.occurredAt.toISOString()
        : row.occurredAt.toString(),
    userId: row.userId,
    actorName: row.actorName,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    unitId: row.unitId,
    periodId: row.periodId,
    oldValues: row.oldValues,
    newValues: row.newValues,
    changedFields: row.changedFields,
    reason: row.reason,
    ipAddress: row.ipAddress,
    requestId: row.requestId,
    userAgent: row.userAgent,
  };
}
