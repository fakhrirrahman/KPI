import type { UserAccess } from "@/lib/auth/rbac";
import { db } from "@/lib/db/prisma";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "CHECK"
  | "REVISION"
  | "LOCK"
  | "UNLOCK"
  | "IMPORT";

export interface AuditRequestMeta {
  ipAddress?: string | null;
  requestId?: string | null;
  userAgent?: string | null;
}

export interface RecordAuditLogInput {
  actor: Pick<UserAccess, "userId" | "name" | "email" | "roleCodes">;
  action: AuditAction | string;
  entityType: string;
  entityId: string | number;
  unitId?: number | null;
  periodId?: number | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason?: string | null;
  meta?: AuditRequestMeta;
}

export function extractAuditRequestMeta(headers: Headers): AuditRequestMeta {
  const forwarded = headers.get("x-forwarded-for");
  const ipAddress =
    forwarded?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    null;

  return {
    ipAddress,
    requestId: headers.get("x-request-id")?.trim() || crypto.randomUUID(),
    userAgent: headers.get("user-agent")?.trim() || null,
  };
}

export function computeChangedFields(
  oldValues?: Record<string, unknown> | null,
  newValues?: Record<string, unknown> | null
): string[] {
  if (!oldValues && !newValues) return [];
  if (!oldValues && newValues) return Object.keys(newValues);
  if (oldValues && !newValues) return Object.keys(oldValues);

  const keys = new Set([
    ...Object.keys(oldValues ?? {}),
    ...Object.keys(newValues ?? {}),
  ]);
  const changed: string[] = [];

  for (const key of keys) {
    const prev = oldValues?.[key];
    const next = newValues?.[key];
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      changed.push(key);
    }
  }

  return changed;
}

export async function recordAuditLog(input: RecordAuditLogInput) {
  const changedFields = computeChangedFields(input.oldValues, input.newValues);
  const actorName = input.actor.name?.trim() || input.actor.email;
  const actorRole = input.actor.roleCodes.join(",") || "unknown";

  return db.orm.public.AuditLog.create({
    userId: input.actor.userId,
    actorName,
    actorRole,
    action: input.action,
    entityType: input.entityType,
    entityId: String(input.entityId),
    unitId: input.unitId ?? null,
    periodId: input.periodId ?? null,
    oldValues: (input.oldValues ?? null) as never,
    newValues: (input.newValues ?? null) as never,
    changedFields: (changedFields.length > 0 ? changedFields : null) as never,
    reason: input.reason ?? null,
    ipAddress: input.meta?.ipAddress ?? null,
    requestId: input.meta?.requestId ?? null,
    userAgent: input.meta?.userAgent ?? null,
  });
}
