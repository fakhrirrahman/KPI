import "dotenv/config";
import { hashPassword } from "@/lib/auth/password";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_CODES,
  DEFAULT_ROLES,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";
import {
  summarizeScoringScheme,
  type ScoringSchemeRule,
} from "@/lib/kpi/scoring";
import {
  Y2_KPI_DEFINITIONS,
  Y2_SCORING_SCHEMES,
  Y2_UNIT_GROUPS,
  Y2_UNITS,
} from "./seed-y2-data";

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

/** Periode Y2 resmi (Agustus 2025 - Juli 2026) + sisa tahun berjalan (Agustus - Desember 2026) */
const Y2_PERIODS: Array<{ year: number; month: number }> = [
  { year: 2025, month: 8 },
  { year: 2025, month: 9 },
  { year: 2025, month: 10 },
  { year: 2025, month: 11 },
  { year: 2025, month: 12 },
  { year: 2026, month: 1 },
  { year: 2026, month: 2 },
  { year: 2026, month: 3 },
  { year: 2026, month: 4 },
  { year: 2026, month: 5 },
  { year: 2026, month: 6 },
  { year: 2026, month: 7 },
  { year: 2026, month: 8 },
  { year: 2026, month: 9 },
  { year: 2026, month: 10 },
  { year: 2026, month: 11 },
  { year: 2026, month: 12 },
];

/** Kode seed lama (sebelum sinkronisasi Excel Y2) untuk dibersihkan secara aman jika belum memiliki KpiEntry */
const LEGACY_UNIT_GROUP_CODES = new Set([
  "L1_NSOC",
  "L2_NOC",
  "L2_SOC",
  "L2_MENE",
  "SUPPORTING",
]);
const LEGACY_UNIT_CODES = new Set(["NSOC", "NIM", "SIM", "MENE", "SUPPORTING"]);
const LEGACY_KPI_PREFIXES = [
  "NSOC-L1-",
  "NIM-L2-",
  "SIM-L2-",
  "MENE-L2-",
  "SUP-",
];
const LEGACY_SCHEME_CODES = new Set([
  "MTTD_MIN_20_25",
  "SLA_PCT_97_4T",
  "RCA_PCT_85_4T",
  "COUNT_DELIVERABLE_4",
]);
const LEGACY_USER_EMAILS = new Set([
  "unit.nsoc@kpi.local",
  "unit.nim@kpi.local",
  "unit.sim@kpi.local",
  "unit.mene@kpi.local",
  "unit.supporting@kpi.local",
]);

async function cleanupLegacyDemoSeed() {
  const existingEntries = await db.orm.public.KpiEntry.all();
  const defIdsWithEntries = new Set(existingEntries.map((e) => e.kpiDefinitionId));

  // 1. Hapus Master KPI lama jika belum dipakai di KpiEntry
  const allDefs = await db.orm.public.KpiDefinition.all();
  let removedDefs = 0;
  for (const def of allDefs) {
    const isLegacy = LEGACY_KPI_PREFIXES.some((prefix) =>
      def.code.toUpperCase().startsWith(prefix)
    );
    if (isLegacy && !defIdsWithEntries.has(def.id)) {
      await db.orm.public.KpiDefinition.where({ id: def.id }).delete();
      removedDefs++;
    }
  }

  // 2. Hapus Unit lama jika sudah tidak memiliki KpiDefinition
  const remainingDefs = await db.orm.public.KpiDefinition.all();
  const unitIdsInUse = new Set(remainingDefs.map((d) => d.unitId));
  const allUnits = await db.orm.public.Unit.all();
  let removedUnits = 0;
  for (const unit of allUnits) {
    if (LEGACY_UNIT_CODES.has(unit.code) && !unitIdsInUse.has(unit.id)) {
      await db.orm.public.Unit.where({ id: unit.id }).delete();
      removedUnits++;
    }
  }

  // 3. Hapus UnitGroup lama jika sudah tidak memiliki Unit
  const remainingUnits = await db.orm.public.Unit.all();
  const groupIdsInUse = new Set(remainingUnits.map((u) => u.unitGroupId));
  const allGroups = await db.orm.public.UnitGroup.all();
  let removedGroups = 0;
  for (const group of allGroups) {
    if (LEGACY_UNIT_GROUP_CODES.has(group.code) && !groupIdsInUse.has(group.id)) {
      await db.orm.public.UnitGroup.where({ id: group.id }).delete();
      removedGroups++;
    }
  }

  // 4. Hapus ScoringScheme lama yang sudah tidak dipakai
  const schemeIdsInUse = new Set(
    remainingDefs
      .map((d) => d.scoringSchemeId)
      .filter((id): id is number => id !== null)
  );
  const allSchemes = await db.orm.public.ScoringScheme.all();
  let removedSchemes = 0;
  for (const scheme of allSchemes) {
    if (
      LEGACY_SCHEME_CODES.has(scheme.code.toUpperCase()) &&
      !schemeIdsInUse.has(scheme.id)
    ) {
      await db.orm.public.ScoringScheme.where({ id: scheme.id }).delete();
      removedSchemes++;
    }
  }

  // 5. Hapus akun operator unit lama (unit.nsoc, unit.nim, dll.) jika tidak punya audit/entry
  let removedUsers = 0;
  const allUsers = await db.orm.public.User.all();
  for (const user of allUsers) {
    if (LEGACY_USER_EMAILS.has(user.email.toLowerCase())) {
      try {
        await db.orm.public.User.where({ id: user.id }).delete();
        removedUsers++;
      } catch {
        // Biarkan jika user sudah memiliki referensi KpiEntry / AuditLog
      }
    }
  }

  if (
    removedDefs + removedUnits + removedGroups + removedSchemes + removedUsers >
    0
  ) {
    console.log(
      `Cleaned legacy demo seed: ${removedDefs} KPIs, ${removedUnits} units, ${removedGroups} groups, ${removedSchemes} schemes, ${removedUsers} users.`
    );
  }
}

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

    const desiredPermIds = new Set(
      def.permissions
        .map((permCode) => permissionIdByCode.get(permCode))
        .filter((id): id is number => id !== undefined)
    );

    // Tambah permission yang belum ada
    for (const permissionId of desiredPermIds) {
      if (existingPermIds.has(permissionId)) continue;
      await db.orm.public.RolePermission.create({
        roleId,
        permissionId,
      });
      existingPermIds.add(permissionId);
    }

    // Hapus permission lama yang sudah dicabut dari role sistem default
    if (existing && def.isSystem) {
      for (const rp of existing.permissions) {
        if (!desiredPermIds.has(rp.permissionId)) {
          await db.orm.public.RolePermission.where({
            roleId,
            permissionId: rp.permissionId,
          }).delete();
        }
      }
    }
  }

  console.log(`Roles ready: ${roleIdByCode.size} default roles synced.`);
  return roleIdByCode;
}

async function seedSuperadmin(superadminRoleId: number): Promise<number> {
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
    return existing.id;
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
  return created.id;
}

async function seedUnitGroupsAndUnits(): Promise<Map<string, number>> {
  const existingGroups = await db.orm.public.UnitGroup.all();
  const groupIdByCode = new Map(existingGroups.map((g) => [g.code, g.id]));
  let createdGroups = 0;

  for (const def of Y2_UNIT_GROUPS) {
    const existingId = groupIdByCode.get(def.code);
    if (existingId) {
      await db.orm.public.UnitGroup.where({ id: existingId }).update({
        name: def.name,
        inTotalScore: def.inTotalScore,
        sortOrder: def.sortOrder,
        isActive: true,
      });
      continue;
    }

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
  const unitIdByCode = new Map(existingUnits.map((u) => [u.code, u.id]));
  let createdUnits = 0;

  for (const def of Y2_UNITS) {
    const unitGroupId = groupIdByCode.get(def.groupCode);
    if (!unitGroupId) continue;

    const existingId = unitIdByCode.get(def.code);
    if (existingId) {
      await db.orm.public.Unit.where({ id: existingId }).update({
        unitGroupId,
        name: def.name,
        level: def.level,
        sortOrder: def.sortOrder,
        isActive: true,
      });
      continue;
    }

    const created = await db.orm.public.Unit.create({
      unitGroupId,
      code: def.code,
      name: def.name,
      level: def.level,
      sortOrder: def.sortOrder,
      isActive: true,
    });
    unitIdByCode.set(created.code, created.id);
    createdUnits++;
  }

  console.log(
    `UnitGroups ready: ${Y2_UNIT_GROUPS.length} (${createdGroups} created); Units ready: ${Y2_UNITS.length} (${createdUnits} created).`
  );
  return unitIdByCode;
}

async function seedUnitAndAdminUsers(
  roleIdByCode: Map<string, number>,
  unitIdByCode: Map<string, number>
) {
  const defaultPassword = process.env.SEED_SUPERADMIN_PASSWORD || "ChangeMe123!";
  const passwordHash = await hashPassword(defaultPassword);

  const userDefs: Array<{
    email: string;
    username: string;
    name: string;
    roleCode: string;
    unitCode: string | null;
  }> = [
    {
      email: "admin@kpi.local",
      username: "admin",
      name: "Admin NSOC",
      roleCode: DEFAULT_ROLE_CODES.ADMIN,
      unitCode: null,
    },
    ...Y2_UNITS.map((unit) => {
      const slug = unit.code.toLowerCase();
      return {
        email: `unit.${slug}@kpi.local`,
        username: `unit.${slug}`,
        name: `Operator ${unit.name}`,
        roleCode: DEFAULT_ROLE_CODES.UNIT,
        unitCode: unit.code,
      };
    }),
  ];

  let createdCount = 0;

  for (const def of userDefs) {
    const roleId = roleIdByCode.get(def.roleCode);
    if (!roleId) continue;
    const unitId = def.unitCode ? (unitIdByCode.get(def.unitCode) ?? null) : null;

    const existing = await db.orm.public.User.where({ email: def.email })
      .include("roles")
      .first();

    if (existing) {
      const hasAssignment = existing.roles.some(
        (ur) => ur.roleId === roleId && ur.unitId === unitId
      );
      if (!hasAssignment) {
        await db.orm.public.UserRole.create({
          userId: existing.id,
          roleId,
          unitId,
        });
      }
      continue;
    }

    const created = await db.orm.public.User.create({
      email: def.email,
      username: def.username,
      name: def.name,
      passwordHash,
      isActive: true,
    });

    await db.orm.public.UserRole.create({
      userId: created.id,
      roleId,
      unitId,
    });
    createdCount++;
  }

  console.log(
    `Admin & Unit operator users ready: ${userDefs.length} total (${createdCount} newly created, default password: ${defaultPassword}).`
  );
}

async function seedPeriods() {
  const existing = await db.orm.public.Period.all();
  const byKey = new Map(existing.map((p) => [`${p.year}-${p.month}`, p]));
  let createdCount = 0;

  for (const p of Y2_PERIODS) {
    const key = `${p.year}-${p.month}`;
    if (byKey.has(key)) continue;

    const monthName = MONTH_NAMES_ID[p.month - 1] ?? `Bulan ${p.month}`;
    const created = await db.orm.public.Period.create({
      year: p.year,
      month: p.month,
      label: `${monthName} ${p.year}`,
      status: "OPEN",
    });
    byKey.set(key, created);
    createdCount++;
  }

  console.log(
    `Periods ready (Y2 Aug 2025 - Dec 2026): ${Y2_PERIODS.length} synced (${createdCount} newly created).`
  );
}

async function seedScoringSchemes(): Promise<Map<string, ScoringSchemeRule>> {
  const existing = await db.orm.public.ScoringScheme.include("tiers").all();
  const byCode = new Map(existing.map((s) => [s.code.toUpperCase(), s]));
  const result = new Map<string, ScoringSchemeRule>();
  let createdCount = 0;
  let updatedCount = 0;

  for (const def of Y2_SCORING_SCHEMES) {
    const existingScheme = byCode.get(def.code);

    if (existingScheme) {
      await db.orm.public.ScoringScheme.where({ id: existingScheme.id }).update({
        name: def.name,
        description: def.description,
        valueType: def.valueType,
        direction: def.direction,
        unitLabel: def.unitLabel,
        isActive: true,
        sortOrder: def.sortOrder,
      });

      // Sinkronkan tier persis mengikuti aturan Excel Y2
      for (const oldTier of existingScheme.tiers) {
        await db.orm.public.ScoringTier.where({ id: oldTier.id }).delete();
      }

      const syncedTiers = [];
      for (const tier of def.tiers) {
        const t = await db.orm.public.ScoringTier.create({
          scoringSchemeId: existingScheme.id,
          label: tier.label,
          operator: tier.operator,
          minValue: tier.minValue,
          maxValue: tier.maxValue,
          matchText: tier.matchText,
          scoreRatio: tier.scoreRatio,
          achievementStatus: tier.achievementStatus,
          sortOrder: tier.sortOrder,
        });
        syncedTiers.push(t);
      }

      result.set(def.code, {
        id: existingScheme.id,
        code: def.code,
        name: def.name,
        valueType: def.valueType,
        direction: def.direction,
        unitLabel: def.unitLabel,
        tiers: syncedTiers,
      });
      updatedCount++;
      continue;
    }

    const created = await db.orm.public.ScoringScheme.create({
      code: def.code,
      name: def.name,
      description: def.description,
      valueType: def.valueType,
      direction: def.direction,
      unitLabel: def.unitLabel,
      isActive: true,
      sortOrder: def.sortOrder,
    });

    const createdTiers = [];
    for (const tier of def.tiers) {
      const t = await db.orm.public.ScoringTier.create({
        scoringSchemeId: created.id,
        label: tier.label,
        operator: tier.operator,
        minValue: tier.minValue,
        maxValue: tier.maxValue,
        matchText: tier.matchText,
        scoreRatio: tier.scoreRatio,
        achievementStatus: tier.achievementStatus,
        sortOrder: tier.sortOrder,
      });
      createdTiers.push(t);
    }

    result.set(def.code, {
      id: created.id,
      code: created.code,
      name: created.name,
      valueType: created.valueType,
      direction: created.direction,
      unitLabel: created.unitLabel,
      tiers: createdTiers,
    });
    createdCount++;
  }

  console.log(
    `ScoringSchemes ready: ${result.size} total (${createdCount} created, ${updatedCount} synced).`
  );
  return result;
}

async function seedKpiDefinitions(
  unitIdByCode: Map<string, number>,
  schemeByCode: Map<string, ScoringSchemeRule>
) {
  const existingDefs = await db.orm.public.KpiDefinition.all();
  const defByCode = new Map(existingDefs.map((d) => [d.code.toUpperCase(), d]));

  let createdDefs = 0;
  let updatedDefs = 0;

  for (const def of Y2_KPI_DEFINITIONS) {
    const unitId = unitIdByCode.get(def.unitCode);
    const scheme = schemeByCode.get(def.schemeCode);
    if (!unitId || !scheme) {
      throw new Error(
        `Missing unit (${def.unitCode}) or scheme (${def.schemeCode}) for KPI ${def.code}`
      );
    }

    const existingDef = defByCode.get(def.code.toUpperCase());
    const scoringCriteria = summarizeScoringScheme(scheme);

    if (existingDef) {
      await db.orm.public.KpiDefinition.where({ id: existingDef.id }).update({
        unitId,
        scoringSchemeId: scheme.id,
        service: def.service,
        scope: def.scope,
        metric: def.metric,
        description: def.description,
        target: def.target,
        periodMeasurement: def.periodMeasurement,
        sourceData: def.sourceData,
        weight: def.weight,
        scoringCriteria,
        sortOrder: def.sortOrder,
        isActive: true,
      });
      updatedDefs++;
      continue;
    }

    await db.orm.public.KpiDefinition.create({
      unitId,
      scoringSchemeId: scheme.id,
      code: def.code.toUpperCase(),
      service: def.service,
      scope: def.scope,
      metric: def.metric,
      description: def.description,
      target: def.target,
      periodMeasurement: def.periodMeasurement,
      sourceData: def.sourceData,
      weight: def.weight,
      scoringCriteria,
      sortOrder: def.sortOrder,
      isActive: true,
    });
    createdDefs++;
  }

  console.log(
    `KpiDefinitions ready: ${Y2_KPI_DEFINITIONS.length} total (${createdDefs} created, ${updatedDefs} synced). KpiEntry tetap kosong untuk input aktual.`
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
    await cleanupLegacyDemoSeed();

    const unitIdByCode = await seedUnitGroupsAndUnits();
    await seedUnitAndAdminUsers(roleIdByCode, unitIdByCode);
    await seedPeriods();
    const schemeByCode = await seedScoringSchemes();
    await seedKpiDefinitions(unitIdByCode, schemeByCode);

    console.log("Database seeding (Y2 NSOC Master Data) completed successfully.");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Failed to run database seed:", error);
  process.exit(1);
});
