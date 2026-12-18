import { db } from "@/lib/db/prisma";

export const authRepository = {
  async findByEmail(email: string) {
    return db.orm.public.User.first({ email: email.toLowerCase() });
  },
};
