import { SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";

export interface CreateNotificationInput {
  userId: number;
  type: string;
  severity: string;
  title: string;
  message: string;
  href?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  actorName?: string | null;
}

export const notificationRepository = {
  async findForUser(userId: number, limit = 30) {
    return db.orm.public.Notification.where({ userId })
      .orderBy((n) => n.id.desc())
      .limit(limit)
      .all();
  },

  async countUnread(userId: number): Promise<number> {
    const res = await db.orm.public.Notification.where({
      userId,
      isRead: false,
    }).aggregate((agg) => ({ total: agg.count() }));
    return Number(res.total ?? 0);
  },

  async findByIdForUser(id: number, userId: number) {
    return db.orm.public.Notification.where({ id, userId }).first();
  },

  async create(input: CreateNotificationInput) {
    return db.orm.public.Notification.create({
      userId: input.userId,
      type: input.type,
      severity: input.severity,
      title: input.title,
      message: input.message,
      href: input.href ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      actorName: input.actorName ?? null,
      isRead: false,
      readAt: null,
    });
  },

  async markRead(id: number, userId: number) {
    await db.orm.public.Notification.where({ id, userId }).update({
      isRead: true,
      readAt: new Date(),
    });
    return notificationRepository.findByIdForUser(id, userId);
  },

  async markAllRead(userId: number) {
    await db.orm.public.Notification.where({ userId, isRead: false }).update({
      isRead: true,
      readAt: new Date(),
    });
  },

  /**
   * Mengambil semua userId aktif yang memiliki kode permission tertentu
   * (atau berperan sebagai SUPERADMIN).
   */
  async findActiveUserIdsByPermission(
    permissionCode: string
  ): Promise<number[]> {
    const users = await db.orm.public.User.where({ isActive: true })
      .include("roles", (ur) =>
        ur.include("role", (r) =>
          r.include("permissions", (rp) => rp.include("permission"))
        )
      )
      .all();

    const matched: number[] = [];
    for (const user of users) {
      const hasAccess = user.roles.some((ur) => {
        const role = ur.role;
        if (!role) return false;
        if (role.code === SUPERADMIN_ROLE_CODE) return true;
        return role.permissions.some(
          (rp) => rp.permission?.code === permissionCode
        );
      });
      if (hasAccess) {
        matched.push(user.id);
      }
    }

    return matched;
  },

  /**
   * Mengambil semua userId aktif yang memegang peran dengan kode tertentu
   * (opsional difilter berdasarkan unitId tertentu).
   */
  async findActiveUserIdsByRoleCode(
    roleCode: string,
    unitId?: number
  ): Promise<number[]> {
    const users = await db.orm.public.User.where({ isActive: true })
      .include("roles", (ur) => ur.include("role"))
      .all();

    const matched: number[] = [];
    for (const user of users) {
      const ok = user.roles.some((ur) => {
        if (ur.role?.code !== roleCode) return false;
        if (unitId === undefined) return true;
        return ur.unitId === null || ur.unitId === unitId;
      });
      if (ok) {
        matched.push(user.id);
      }
    }
    return matched;
  },

  async findActiveUserIdByNik(nik: string | null | undefined): Promise<number | null> {
    const trimmed = nik?.trim();
    if (!trimmed) return null;
    const user = await db.orm.public.User.where({
      nik: trimmed,
      isActive: true,
    }).first();
    return user?.id ?? null;
  },
};
