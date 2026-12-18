import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import {
  DEFAULT_ROLE_CODES,
  PERMISSIONS,
  resolveUnitScorecardLevel,
  SUPERADMIN_ROLE_CODE,
  type PermissionCode,
  type ScorecardLevel,
} from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { CACHE_TAGS, userAccessTag } from "@/lib/cache/tags";
import { db } from "@/lib/db/prisma";

export interface RoleSummary {
  id: number;
  code: string;
  name: string;
  isSystem: boolean;
}

export interface UnitSummary {
  id: number;
  code: string;
  name: string;
  level: string;
  unitGroupId: number;
}

export interface UserUnitAssignment {
  id: number;
  roleId: number;
  roleCode: string;
  roleName: string;
  unitId: number | null;
  unit: UnitSummary | null;
}

export interface UserAccess {
  userId: number;
  email: string;
  username: string | null;
  nik: string | null;
  name: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  roleCodes: string[];
  permissions: string[];
  isSuperadmin: boolean;
  hasAllUnitsAccess: boolean;
  allowedUnitIds: number[];
  unitAssignments: UserUnitAssignment[];
}

async function fetchUserAccessCached(
  userId: number
): Promise<UserAccess | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.USER_ACCESS, userAccessTag(userId));

  const user = await db.orm.public.User.where({ id: userId })
    .include("roles", (userRoles) =>
      userRoles
        .include("unit")
        .include("role", (role) =>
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
  const unitIdSet = new Set<number>();
  const unitAssignments: UserUnitAssignment[] = [];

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

    const unitSummary: UnitSummary | null = userRole.unit
      ? {
          id: userRole.unit.id,
          code: userRole.unit.code,
          name: userRole.unit.name,
          level: userRole.unit.level,
          unitGroupId: userRole.unit.unitGroupId,
        }
      : null;

    if (userRole.unitId !== null) {
      unitIdSet.add(userRole.unitId);
    }

    unitAssignments.push({
      id: userRole.id,
      roleId: role.id,
      roleCode: role.code,
      roleName: role.name,
      unitId: userRole.unitId,
      unit: unitSummary,
    });
  }

  const roles = Array.from(roleMap.values());
  const roleCodes = roles.map((r) => r.code);
  const isSuperadmin = roleCodes.includes(SUPERADMIN_ROLE_CODE);
  const hasAllUnitsAccess =
    isSuperadmin ||
    roleCodes.includes(DEFAULT_ROLE_CODES.ADMIN) ||
    roleCodes.includes(DEFAULT_ROLE_CODES.STAKEHOLDER);

  return {
    userId: user.id,
    email: user.email,
    username: user.username,
    nik: user.nik,
    name: user.name,
    isActive: user.isActive,
    roles,
    roleCodes,
    permissions: Array.from(permissionSet).sort(),
    isSuperadmin,
    hasAllUnitsAccess,
    allowedUnitIds: Array.from(unitIdSet).sort((a, b) => a - b),
    unitAssignments,
  };
}

export const getUserAccess = cache(
  async (userId: number): Promise<UserAccess | null> => {
    return fetchUserAccessCached(userId);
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

export function canAccessUnit(
  access: Pick<UserAccess, "isSuperadmin" | "hasAllUnitsAccess" | "allowedUnitIds">,
  unitId: number
): boolean {
  if (access.isSuperadmin || access.hasAllUnitsAccess) return true;
  return access.allowedUnitIds.includes(unitId);
}

export function getAccessibleScorecardLevels(
  access: Pick<
    UserAccess,
    "isSuperadmin" | "permissions" | "unitAssignments"
  >
): ScorecardLevel[] {
  if (access.isSuperadmin || hasPermission(access, PERMISSIONS.REPORTS_READ)) {
    return ["L1", "L2"];
  }
  if (!hasPermission(access, PERMISSIONS.KPI_ENTRY_READ)) {
    return [];
  }

  const levels = new Set<ScorecardLevel>();
  for (const assignment of access.unitAssignments) {
    if (!assignment.unit) continue;
    levels.add(resolveUnitScorecardLevel(assignment.unit));
  }
  return (["L1", "L2"] as const).filter((lv) => levels.has(lv));
}
