import { NotFoundError } from "@/app/api/_http/errors";
import {
  toNotificationDto,
  type NotificationDto,
  type NotificationListResponse,
  type NotificationSeverity,
} from "@/app/api/notifications/payload/notification.payload";
import { notificationRepository } from "@/app/api/notifications/repository/notification.repository";
import { DEFAULT_ROLE_CODES, PERMISSIONS } from "@/lib/auth/permissions";
import type { UserAccess } from "@/lib/auth/rbac";
import {
  revalidateCacheTagsOnly,
  userNotificationsTag,
} from "@/lib/cache/tags";
import { getCachedUnreadNotificationCount } from "@/lib/db/queries/master-cache";
import { publishUserNotification } from "@/lib/realtime/events";

export interface DispatchNotificationInput {
  userIds: number[];
  excludeUserId?: number;
  type: string;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  href?: string | null;
  entityType?: string | null;
  entityId?: string | number | null;
  actorName?: string | null;
}

export const notificationService = {
  async listForUser(
    actor: UserAccess,
    limit = 30
  ): Promise<NotificationListResponse> {
    const [rows, unreadCount] = await Promise.all([
      notificationRepository.findForUser(actor.userId, limit),
      notificationRepository.countUnread(actor.userId),
    ]);

    return {
      items: rows.map(toNotificationDto),
      unreadCount,
    };
  },

  async countUnreadForUser(userId: number): Promise<number> {
    return getCachedUnreadNotificationCount(userId);
  },

  async markRead(id: number, actor: UserAccess): Promise<NotificationDto> {
    const existing = await notificationRepository.findByIdForUser(
      id,
      actor.userId
    );
    if (!existing) {
      throw new NotFoundError(`Notifikasi #${id} tidak ditemukan.`);
    }

    if (existing.isRead) {
      return toNotificationDto(existing);
    }

    const updated = await notificationRepository.markRead(id, actor.userId);
    if (!updated) {
      throw new NotFoundError(`Notifikasi #${id} tidak ditemukan.`);
    }

    revalidateCacheTagsOnly(userNotificationsTag(actor.userId));
    return toNotificationDto(updated);
  },

  async markAllRead(actor: UserAccess): Promise<{ unreadCount: number }> {
    await notificationRepository.markAllRead(actor.userId);
    revalidateCacheTagsOnly(userNotificationsTag(actor.userId));
    return { unreadCount: 0 };
  },

  /**
   * Menyimpan notifikasi ke database untuk tiap penerima lalu langsung
   * mendorongnya via SSE (`event: notification`).
   * Selalu safe (tidak melempar error ke caller mutasi utama).
   */
  async dispatch(input: DispatchNotificationInput): Promise<void> {
    try {
      const recipients = Array.from(new Set(input.userIds)).filter(
        (uid) =>
          Number.isInteger(uid) &&
          uid > 0 &&
          (input.excludeUserId === undefined || uid !== input.excludeUserId)
      );

      if (recipients.length === 0) return;

      const severity = input.severity ?? "INFO";
      const entityId =
        input.entityId !== undefined && input.entityId !== null
          ? String(input.entityId)
          : null;

      await Promise.all(
        recipients.map(async (userId) => {
          const created = await notificationRepository.create({
            userId,
            type: input.type,
            severity,
            title: input.title,
            message: input.message,
            href: input.href ?? null,
            entityType: input.entityType ?? null,
            entityId,
            actorName: input.actorName ?? null,
          });
          revalidateCacheTagsOnly(userNotificationsTag(userId));
          publishUserNotification(userId, toNotificationDto(created));
        })
      );
    } catch {
      // Notifikasi tidak boleh menggagalkan transaksi utama
    }
  },

  async notifyPermissionHolders(
    permissionCode: string,
    payload: Omit<DispatchNotificationInput, "userIds">
  ): Promise<void> {
    try {
      const userIds =
        await notificationRepository.findActiveUserIdsByPermission(
          permissionCode
        );
      await notificationService.dispatch({ ...payload, userIds });
    } catch {
      // Safe no-op
    }
  },

  async notifyUnitLeaders(
    unitId: number,
    payload: Omit<DispatchNotificationInput, "userIds">,
    extraUserIds: number[] = []
  ): Promise<void> {
    try {
      const leaderIds =
        await notificationRepository.findActiveUserIdsByRoleCode(
          DEFAULT_ROLE_CODES.LEADER,
          unitId
        );
      await notificationService.dispatch({
        ...payload,
        userIds: [...leaderIds, ...extraUserIds],
      });
    } catch {
      // Safe no-op
    }
  },

  async notifyAllLeaders(
    payload: Omit<DispatchNotificationInput, "userIds">
  ): Promise<void> {
    try {
      const leaderIds =
        await notificationRepository.findActiveUserIdsByRoleCode(
          DEFAULT_ROLE_CODES.LEADER
        );
      await notificationService.dispatch({
        ...payload,
        userIds: leaderIds,
      });
    } catch {
      // Safe no-op
    }
  },

  async notifyCoachingApprovers(
    payload: Omit<DispatchNotificationInput, "userIds">
  ): Promise<void> {
    await notificationService.notifyPermissionHolders(
      PERMISSIONS.COACHING_APPROVE,
      payload
    );
  },

  async notifyKpiVerifiers(
    payload: Omit<DispatchNotificationInput, "userIds">
  ): Promise<void> {
    await notificationService.notifyPermissionHolders(
      PERMISSIONS.KPI_ENTRY_CHECK,
      payload
    );
  },

  async findUserIdByNik(nik: string | null | undefined): Promise<number | null> {
    try {
      return await notificationRepository.findActiveUserIdByNik(nik);
    } catch {
      return null;
    }
  },
};
