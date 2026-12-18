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
  removed: number;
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

  const defaultLeaderUnit = units[0] ?? null;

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
      email: "leader@kpi.local",
      username: "leader",
      name: "Leader NSOC",
      roleCode: DEFAULT_ROLE_CODES.LEADER,
      unitCode: defaultLeaderUnit?.code ?? null,
    },
    {
      email: "stakeholder@kpi.local",
      username: "stakeholder",
      name: "Stakeholder NSOC",
      roleCode: DEFAULT_ROLE_CODES.STAKEHOLDER,
      unitCode: null,
    },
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
  let fallbackOwnerId: number | null = null;
  let leaderUserId: number | null = null;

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
    let userId: number;

    if (existing) {
      await db.orm.public.User.where({ id: existing.id }).update({
        email,
        username: def.username,
        name: def.name,
        passwordHash,
        isActive: true,
      });
      // Pertahankan unit yang sudah diatur Admin untuk Leader jika sudah punya role assignment
      const existingRoles = await db.orm.public.UserRole.where({
        userId: existing.id,
      }).all();
      const hasMatchingRole = existingRoles.some((ur) => ur.roleId === roleId);
      if (def.roleCode !== DEFAULT_ROLE_CODES.LEADER || !hasMatchingRole) {
        await db.orm.public.UserRole.where({ userId: existing.id }).delete();
        await db.orm.public.UserRole.create({
          userId: existing.id,
          roleId,
          unitId,
        });
      }
      userId = existing.id;
      updated++;
    } else {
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
      userId = createdUser.id;
      created++;
    }

    if (def.roleCode === DEFAULT_ROLE_CODES.SUPERADMIN) {
      fallbackOwnerId = userId;
    }
    if (def.roleCode === DEFAULT_ROLE_CODES.LEADER) {
      leaderUserId = userId;
    }
  }

  // Bersihkan akun massal legacy (unit.*@kpi.local) agar tersisa tepat 4 akun default (1 per role)
  const reassignToId = leaderUserId ?? fallbackOwnerId;
  const allUsers = await db.orm.public.User.all();
  let removed = 0;

  for (const user of allUsers) {
    const emailLower = user.email.toLowerCase();
    if (!emailLower.startsWith("unit.") || !emailLower.endsWith("@kpi.local")) {
      continue;
    }

    if (reassignToId !== null) {
      await db.orm.public.KpiEntry.where({ createdById: user.id }).update({
        createdById: reassignToId,
      });
      await db.orm.public.CoachingCase.where({ createdById: user.id }).update({
        createdById: reassignToId,
      });
    }

    await db.orm.public.User.where({ id: user.id }).delete();
    removed++;
  }

  return {
    total: accounts.length,
    created,
    updated,
    removed,
    accounts,
  };
}
