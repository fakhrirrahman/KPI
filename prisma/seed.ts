import "dotenv/config";
import { hashPassword } from "@/lib/auth/password";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLES,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";

const DEFAULT_UNIT_GROUPS = [
  { code: "L1_NSOC", name: "L1 NSOC", inTotalScore: true, sortOrder: 1 },
  { code: "L2_NOC", name: "L2 NOC", inTotalScore: true, sortOrder: 2 },
  { code: "L2_SOC", name: "L2 SOC", inTotalScore: true, sortOrder: 3 },
  { code: "L2_MENE", name: "L2 MENE", inTotalScore: true, sortOrder: 4 },
  { code: "SUPPORTING", name: "Supporting", inTotalScore: false, sortOrder: 5 },
] as const;

const DEFAULT_UNITS = [
  { groupCode: "L1_NSOC", code: "NSOC", name: "L1 NSOC", level: "L1", sortOrder: 1 },
  { groupCode: "L2_NOC", code: "NIM", name: "L2 NIM", level: "L2", sortOrder: 2 },
  { groupCode: "L2_SOC", code: "SIM", name: "L2 SIM", level: "L2", sortOrder: 3 },
  { groupCode: "L2_MENE", code: "MENE", name: "L2 MENE", level: "L2", sortOrder: 4 },
  {
    groupCode: "SUPPORTING",
    code: "SUPPORTING",
    name: "Supporting",
    level: "SUPPORTING",
    sortOrder: 5,
  },
] as const;

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

async function seedPermissions(): Promise<Map<string, number>> {
  const existing = await db.orm.public.Permission.all();
  const byCode = new Map(existing.map((p) => [p.code, p.id]));
  let createdCount = 0;

  for (const def of DEFAULT_PERMISSIONS) {
    if (byCode.has(def.code)) continue;

    const created = await db.orm.public.Permission.create({
      code: def.code,
      resource: def.resource,
      action: def.action,
      description: def.description,
    });
    byCode.set(created.code, created.id);
    createdCount++;
  }

  console.log(
    `Permissions ready: ${byCode.size} total (${createdCount} newly created).`
  );
  return byCode;
}

async function seedRoles(
  permissionIdByCode: Map<string, number>
): Promise<Map<string, number>> {
  const existingRoles = await db.orm.public.Role.include("permissions").all();
  const roleByCode = new Map(existingRoles.map((r) => [r.code, r]));
  const roleIdByCode = new Map<string, number>();

  for (const def of DEFAULT_ROLES) {
    let roleId: number;
    let existingPermIds = new Set<number>();

    const existing = roleByCode.get(def.code);
    if (existing) {
      roleId = existing.id;
      existingPermIds = new Set(existing.permissions.map((rp) => rp.permissionId));
    } else {
      const created = await db.orm.public.Role.create({
        code: def.code,
        name: def.name,
        description: def.description,
        isSystem: def.isSystem,
      });
      roleId = created.id;
      console.log(`Created default role: ${def.code}`);
    }

    roleIdByCode.set(def.code, roleId);

    for (const permCode of def.permissions) {
      const permissionId = permissionIdByCode.get(permCode);
      if (!permissionId || existingPermIds.has(permissionId)) continue;

      await db.orm.public.RolePermission.create({
        roleId,
        permissionId,
      });
      existingPermIds.add(permissionId);
    }
  }

  console.log(`Roles ready: ${roleIdByCode.size} default roles synced.`);
  return roleIdByCode;
}

async function seedSuperadmin(superadminRoleId: number) {
  const email = (process.env.SEED_SUPERADMIN_EMAIL || "superadmin@kpi.local")
    .trim()
    .toLowerCase();
  const username = (
    process.env.SEED_SUPERADMIN_USERNAME || "superadmin"
  ).trim();
  const name = (process.env.SEED_SUPERADMIN_NAME || "Super Admin").trim();
  const password = process.env.SEED_SUPERADMIN_PASSWORD || "ChangeMe123!";

  const existingByEmail = await db.orm.public.User.where({ email })
    .include("roles")
    .first();
  const existing =
    existingByEmail ??
    (await db.orm.public.User.where({ username }).include("roles").first());

  const passwordHash = await hashPassword(password);

  if (existing) {
    await db.orm.public.User.where({ id: existing.id }).update({
      email,
      username,
      name,
      passwordHash,
      isActive: true,
    });

    const hasSuperadminRole = existing.roles.some(
      (ur) => ur.roleId === superadminRoleId && ur.unitId === null
    );
    if (!hasSuperadminRole) {
      await db.orm.public.UserRole.create({
        userId: existing.id,
        roleId: superadminRoleId,
        unitId: null,
      });
    }

    console.log(`Synced SUPERADMIN account: ${email} (username: ${username})`);
    return;
  }

  const created = await db.orm.public.User.create({
    email,
    username,
    name,
    passwordHash,
    isActive: true,
  });

  await db.orm.public.UserRole.create({
    userId: created.id,
    roleId: superadminRoleId,
    unitId: null,
  });

  console.log(`Created SUPERADMIN account: ${email} (username: ${username})`);
}

async function seedUnitGroupsAndUnits() {
  const existingGroups = await db.orm.public.UnitGroup.all();
  const groupIdByCode = new Map(existingGroups.map((g) => [g.code, g.id]));
  let createdGroups = 0;

  for (const def of DEFAULT_UNIT_GROUPS) {
    if (groupIdByCode.has(def.code)) continue;

    const created = await db.orm.public.UnitGroup.create({
      code: def.code,
      name: def.name,
      inTotalScore: def.inTotalScore,
      sortOrder: def.sortOrder,
      isActive: true,
    });
    groupIdByCode.set(created.code, created.id);
    createdGroups++;
  }

  const existingUnits = await db.orm.public.Unit.all();
  const unitByCode = new Set(existingUnits.map((u) => u.code));
  let createdUnits = 0;

  for (const def of DEFAULT_UNITS) {
    if (unitByCode.has(def.code)) continue;
    const unitGroupId = groupIdByCode.get(def.groupCode);
    if (!unitGroupId) continue;

    await db.orm.public.Unit.create({
      unitGroupId,
      code: def.code,
      name: def.name,
      level: def.level,
      sortOrder: def.sortOrder,
      isActive: true,
    });
    unitByCode.add(def.code);
    createdUnits++;
  }

  console.log(
    `UnitGroups ready: ${groupIdByCode.size} (${createdGroups} created); Units ready: ${unitByCode.size} (${createdUnits} created).`
  );
}

async function seedPeriods() {
  const year = new Date().getFullYear();
  const existing = await db.orm.public.Period.where({ year }).all();
  const existingMonths = new Set(existing.map((p) => p.month));
  let createdCount = 0;

  for (let month = 1; month <= 12; month++) {
    if (existingMonths.has(month)) continue;

    const monthName = MONTH_NAMES_ID[month - 1] ?? `Bulan ${month}`;
    await db.orm.public.Period.create({
      year,
      month,
      label: `${monthName} ${year}`,
      status: "OPEN",
    });
    createdCount++;
  }

  console.log(
    `Periods ready for ${year}: 12 total (${createdCount} newly created).`
  );
}

async function main() {
  try {
    const permissionIdByCode = await seedPermissions();
    const roleIdByCode = await seedRoles(permissionIdByCode);

    const superadminRoleId = roleIdByCode.get(SUPERADMIN_ROLE_CODE);
    if (!superadminRoleId) {
      throw new Error("Superadmin role was not initialized.");
    }

    await seedSuperadmin(superadminRoleId);
    await seedUnitGroupsAndUnits();
    await seedPeriods();
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Failed to run database seed:", error);
  process.exit(1);
});
