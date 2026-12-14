import { db } from "@/lib/db/prisma";

export const auditLogRepository = {
  async findAll() {
    return db.orm.public.AuditLog.all();
  },
};
