import { cache } from "react";
import {
  SUPERADMIN_ROLE_CODE,
  type PermissionCode,
} from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db/prisma";

export interface RoleSummary {
  id: number;
  code: string;
  name: string;
  isSystem: boolean;
}

export interface UserAccess {
  userId: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  roleCodes: string[];
  permissions: string[];
  isSuperadmin: boolean;
}

export const getUserAccess = cache(
  async (userId: number): Promise<UserAccess | null> => {
    const user = await db.orm.public.User.where({ id: userId })
      .include("roles", (userRoles) =>
        userRoles.include("role", (role) =>
          role.include("permissions", (rolePerms) =>
            rolePerms.include("permission")
          )
        )
      )
      .first();

    if (!user) {
      return null;
    }

    const roleMap = new Map<number, RoleSummary>();
    const permissionSet = new Set<string>();

    for (const userRole of user.roles) {
      const role = userRole.role;
      if (!role) continue;

      roleMap.set(role.id, {
        id: role.id,
        code: role.code,
        name: role.name,
        isSystem: role.isSystem,
      });

      for (const rolePerm of role.permissions) {
        if (rolePerm.permission) {
          permissionSet.add(rolePerm.permission.code);
        }
      }
    }

    const roles = Array.from(roleMap.values());
    const roleCodes = roles.map((r) => r.code);
    const isSuperadmin = roleCodes.includes(SUPERADMIN_ROLE_CODE);

    return {
      userId: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      isActive: user.isActive,
      roles,
      roleCodes,
      permissions: Array.from(permissionSet).sort(),
      isSuperadmin,
    };
  }
);

export const getCurrentUserAccess = cache(
  async (): Promise<UserAccess | null> => {
    const session = await getSession();
    if (!session) {
      return null;
    }

    const access = await getUserAccess(session.userId);
    if (!access || !access.isActive) {
      return null;
    }

    return access;
  }
);

export function hasPermission(
  access: Pick<UserAccess, "isSuperadmin" | "permissions">,
  permission: PermissionCode | string
): boolean {
  if (access.isSuperadmin) return true;
  return access.permissions.includes(permission);
}

export function hasAnyPermission(
  access: Pick<UserAccess, "isSuperadmin" | "permissions">,
  permissions: readonly (PermissionCode | string)[]
): boolean {
  if (access.isSuperadmin) return true;
  return permissions.some((code) => access.permissions.includes(code));
}

export function hasAllPermissions(
  access: Pick<UserAccess, "isSuperadmin" | "permissions">,
  permissions: readonly (PermissionCode | string)[]
): boolean {
  if (access.isSuperadmin) return true;
  return permissions.every((code) => access.permissions.includes(code));
}
