import { db } from "@/lib/db/prisma";
import type {
  CreateUserPayload,
  UpdateUserPayload,
} from "@/app/api/users/payload/user.payload";

export const userRepository = {
  async findAll() {
    return db.orm.public.User.all();
  },

  async findById(id: number) {
    return db.orm.public.User.first({ id });
  },

  async findByEmail(email: string) {
    return db.orm.public.User.first({ email });
  },

  async create(payload: CreateUserPayload) {
    return db.orm.public.User.create({
      email: payload.email,
      username: payload.username ?? null,
      name: payload.name ?? null,
    });
  },

  async update(id: number, payload: UpdateUserPayload) {
    const data: {
      email?: string;
      username?: string | null;
      name?: string | null;
    } = {};

    if (payload.email !== undefined) data.email = payload.email;
    if (payload.username !== undefined) data.username = payload.username;
    if (payload.name !== undefined) data.name = payload.name;

    await db.orm.public.User.where({ id }).update(data);
    return db.orm.public.User.first({ id });
  },

  async remove(id: number) {
    await db.orm.public.User.where({ id }).delete();
  },
};
