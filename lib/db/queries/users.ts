import { cache } from "react";
import { db } from "@/lib/db/prisma";

export const getUserByEmail = cache(async (email: string) => {
  return db.orm.public.User.where({ email }).first();
});

export const getUsers = cache(async () => {
  return db.orm.public.User.all();
});
