import type { RealtimeNotificationPayload } from "@/lib/realtime/events";

export type NotificationSeverity = "INFO" | "SUCCESS" | "WARNING" | "ERROR";

export type NotificationDto = RealtimeNotificationPayload;

export interface NotificationListResponse {
  items: NotificationDto[];
  unreadCount: number;
}

interface RawNotificationRow {
  id: number;
  type: string;
  severity: string;
  title: string;
  message: string;
  href: string | null;
  entityType: string | null;
  entityId: string | null;
  actorName: string | null;
  isRead: boolean;
  readAt: Date | string | null;
  createdAt: Date | string;
}

function normalizeSeverity(val: string): NotificationSeverity {
  if (val === "SUCCESS" || val === "WARNING" || val === "ERROR") {
    return val;
  }
  return "INFO";
}

function toIsoString(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

export function toNotificationDto(row: RawNotificationRow): NotificationDto {
  return {
    id: row.id,
    type: row.type,
    severity: normalizeSeverity(row.severity),
    title: row.title,
    message: row.message,
    href: row.href ?? null,
    entityType: row.entityType ?? null,
    entityId: row.entityId ?? null,
    actorName: row.actorName ?? null,
    isRead: row.isRead,
    readAt: toIsoString(row.readAt),
    createdAt: toIsoString(row.createdAt) ?? new Date().toISOString(),
  };
}
