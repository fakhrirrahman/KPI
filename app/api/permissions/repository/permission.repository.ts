import { db } from "@/lib/db/prisma";

export const permissionRepository = {
  async findAll() {
    return db.orm.public.Permission.all();
  },
};
