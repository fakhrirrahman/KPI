import "dotenv/config";
import { hashPassword } from "@/lib/auth/password";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLES,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";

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
      (ur) => ur.roleId === superadminRoleId
    );
    if (!hasSuperadminRole) {
      await db.orm.public.UserRole.create({
        userId: existing.id,
        roleId: superadminRoleId,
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
  });

  console.log(`Created SUPERADMIN account: ${email} (username: ${username})`);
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
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Failed to run database seed:", error);
  process.exit(1);
});
