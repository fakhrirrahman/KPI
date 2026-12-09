import { db } from "@/lib/db/prisma";

export const authRepository = {
  async findByEmail(email: string) {
    return db.orm.public.User.first({ email: email.toLowerCase() });
  },

  async findRoleByCode(code: string) {
    return db.orm.public.Role.first({ code });
  },

  async createUser(input: {
    email: string;
    name: string;
    passwordHash: string;
    roleId?: number;
  }) {
    const user = await db.orm.public.User.create({
      email: input.email.toLowerCase(),
      name: input.name,
      passwordHash: input.passwordHash,
      isActive: true,
    });

    if (input.roleId !== undefined) {
      await db.orm.public.UserRole.create({
        userId: user.id,
        roleId: input.roleId,
      });
    }

    return user;
  },
};
