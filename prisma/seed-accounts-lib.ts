import { hashPassword } from "@/lib/auth/password";
import { DEFAULT_ROLE_CODES } from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";

const DEFAULT_SEED_PASSWORD = "ChangeMe123!";

export interface SeedUnitRef {
  code: string;
  name: string;
}

export interface SeedAccountDef {
  email: string;
  username: string;
  name: string;
  roleCode: string;
  unitCode: string | null;
}

export interface SeedAccountResult {
  total: number;
  created: number;
  updated: number;
  accounts: SeedAccountDef[];
}

export function getSeedAccountPassword(): string {
  return (
    process.env.SEED_ACCOUNT_PASSWORD ||
    process.env.SEED_SUPERADMIN_PASSWORD ||
    DEFAULT_SEED_PASSWORD
  );
}

export function buildSeedAccountDefs(
  units: readonly SeedUnitRef[]
): SeedAccountDef[] {
  const superadminEmail = (
    process.env.SEED_SUPERADMIN_EMAIL || "superadmin@kpi.local"
  )
    .trim()
    .toLowerCase();
  const superadminUsername = (
    process.env.SEED_SUPERADMIN_USERNAME || "superadmin"
  ).trim();
  const superadminName = (
    process.env.SEED_SUPERADMIN_NAME || "Super Admin"
  ).trim();

  return [
    {
      email: superadminEmail,
      username: superadminUsername,
      name: superadminName,
      roleCode: DEFAULT_ROLE_CODES.SUPERADMIN,
      unitCode: null,
    },
    {
      email: "admin@kpi.local",
      username: "admin",
      name: "Admin NSOC",
      roleCode: DEFAULT_ROLE_CODES.ADMIN,
      unitCode: null,
    },
    {
      email: "stakeholder@kpi.local",
      username: "stakeholder",
      name: "Stakeholder NSOC",
      roleCode: DEFAULT_ROLE_CODES.STAKEHOLDER,
      unitCode: null,
    },
    ...units.map((unit) => {
      const slug = unit.code.toLowerCase();
      return {
        email: `unit.${slug}@kpi.local`,
        username: `unit.${slug}`,
        name: `Leader ${unit.name}`,
        roleCode: DEFAULT_ROLE_CODES.LEADER,
        unitCode: unit.code,
      };
    }),
  ];
}

export async function seedRoleAccounts(
  roleIdByCode: Map<string, number>,
  unitIdByCode: Map<string, number>,
  units: readonly SeedUnitRef[]
): Promise<SeedAccountResult> {
  const accounts = buildSeedAccountDefs(units);
  const passwordHash = await hashPassword(getSeedAccountPassword());

  const requiredRoleCodes = new Set(accounts.map((account) => account.roleCode));
  for (const roleCode of requiredRoleCodes) {
    if (!roleIdByCode.has(roleCode)) {
      throw new Error(
        `Role '${roleCode}' belum tersedia. Jalankan seeder utama (bun run db:seed) terlebih dahulu.`
      );
    }
  }

  let created = 0;
  let updated = 0;

  for (const def of accounts) {
    const roleId = roleIdByCode.get(def.roleCode);
    if (!roleId) continue;

    const unitId = def.unitCode
      ? (unitIdByCode.get(def.unitCode) ?? null)
      : null;
    if (def.unitCode && unitId === null) {
      throw new Error(
        `Unit '${def.unitCode}' belum tersedia untuk akun ${def.email}. Jalankan seeder utama (bun run db:seed) terlebih dahulu.`
      );
    }

    const email = def.email.toLowerCase();
    const existingByEmail = await db.orm.public.User.where({ email }).first();
    const existingByUsername = await db.orm.public.User.where({
      username: def.username,
    }).first();

    if (
      existingByEmail &&
      existingByUsername &&
      existingByEmail.id !== existingByUsername.id
    ) {
      throw new Error(
        `Konflik akun seed: email ${email} dan username ${def.username} sudah dipakai user berbeda.`
      );
    }

    const existing = existingByEmail ?? existingByUsername;

    if (existing) {
      await db.orm.public.User.where({ id: existing.id }).update({
        email,
        username: def.username,
        name: def.name,
        passwordHash,
        isActive: true,
      });
      await db.orm.public.UserRole.where({ userId: existing.id }).delete();
      await db.orm.public.UserRole.create({
        userId: existing.id,
        roleId,
        unitId,
      });
      updated++;
      continue;
    }

    const createdUser = await db.orm.public.User.create({
      email,
      username: def.username,
      name: def.name,
      passwordHash,
      isActive: true,
    });
    await db.orm.public.UserRole.create({
      userId: createdUser.id,
      roleId,
      unitId,
    });
    created++;
  }

  return {
    total: accounts.length,
    created,
    updated,
    accounts,
  };
}
