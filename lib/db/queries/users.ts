import { cache } from "react";
import type { RoleSummary } from "@/lib/auth/rbac";
import { db } from "@/lib/db/prisma";

export interface SafeUser {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles: RoleSummary[];
}

function toSafeUser(row: {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles: ReadonlyArray<{ role: RoleSummary | null }>;
}): SafeUser {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    name: row.name,
    isActive: row.isActive,
    roles: row.roles
      .map((ur) => ur.role)
      .filter((role): role is RoleSummary => role !== null)
      .map((role) => ({
        id: role.id,
        code: role.code,
        name: role.name,
        isSystem: role.isSystem,
      })),
  };
}

export const getUserByEmail = cache(
  async (email: string): Promise<SafeUser | null> => {
    const user = await db.orm.public.User.where({ email: email.toLowerCase() })
      .include("roles", (ur) => ur.include("role"))
      .first();
    return user ? toSafeUser(user) : null;
  }
);

export const getUsers = cache(async (): Promise<SafeUser[]> => {
  const users = await db.orm.public.User.include("roles", (ur) =>
    ur.include("role")
  ).all();
  return users.map(toSafeUser);
});
