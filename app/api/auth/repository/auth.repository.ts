import { db } from "@/lib/db/prisma";

export const authRepository = {
  async findByEmail(email: string) {
    return db.orm.public.User.first({ email: email.toLowerCase() });
  },

  async findByUsername(username: string) {
    return db.orm.public.User.first({ username });
  },

  async findByNik(nik: string) {
    return db.orm.public.User.first({ nik });
  },

  async findById(id: number) {
    return db.orm.public.User.first({ id });
  },

  async updatePasswordHash(id: number, passwordHash: string) {
    await db.orm.public.User.where({ id }).update({ passwordHash });
  },

  async updateProfile(
    id: number,
    input: {
      name: string;
      email: string;
      username: string | null;
      nik: string | null;
    }
  ) {
    await db.orm.public.User.where({ id }).update({
      name: input.name,
      email: input.email,
      username: input.username,
      nik: input.nik,
    });
  },
};
