import "dotenv/config";
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_ROLE_CODES,
  DEFAULT_ROLES,
} from "@/lib/auth/permissions";
import { db } from "@/lib/db/prisma";
import {
  summarizeScoringScheme,
  type ScoringSchemeRule,
} from "@/lib/kpi/scoring";
import { seedRoleAccounts } from "./seed-accounts-lib";
import { seedY2KpiEntries } from "./seed-y2-entries-lib";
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

/** Periode Y2 (Agustus - Desember 2025) serta tahun penuh 2026, 2027, dan 2028 (template KPI sama) */
const SEED_PERIODS: Array<{ year: number; month: number }> = [
  ...Array.from({ length: 5 }, (_, idx) => ({ year: 2025, month: idx + 8 })),
  ...Array.from({ length: 12 }, (_, idx) => ({ year: 2026, month: idx + 1 })),
  ...Array.from({ length: 12 }, (_, idx) => ({ year: 2027, month: idx + 1 })),
  ...Array.from({ length: 12 }, (_, idx) => ({ year: 2028, month: idx + 1 })),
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
  const desiredCodes = new Set<string>(
    DEFAULT_PERMISSIONS.map((d) => d.code)
  );
  let createdCount = 0;
  let removedCount = 0;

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

  for (const perm of existing) {
    if (desiredCodes.has(perm.code)) continue;
    const rolePerms = await db.orm.public.RolePermission.where({
      permissionId: perm.id,
    }).all();
    for (const rp of rolePerms) {
      await db.orm.public.RolePermission.where({
        permissionId: rp.permissionId,
        roleId: rp.roleId,
      }).delete();
    }
    await db.orm.public.Permission.where({ id: perm.id }).delete();
    byCode.delete(perm.code);
    removedCount++;
  }

  console.log(
    `Permissions ready: ${byCode.size} total (${createdCount} newly created, ${removedCount} legacy removed).`
  );
  return byCode;
}

const LEGACY_ROLE_CODES_TO_LEADER = new Set(["unit", "supervisor", "tl"]);
const LEGACY_ROLE_CODES_UNUSED = new Set([
  "manager",
  "employee",
  "unit",
  "supervisor",
  "tl",
  "qc",
  "personel",
]);

async function seedRoles(
  permissionIdByCode: Map<string, number>
): Promise<Map<string, number>> {
  const existingRoles = await db.orm.public.Role.include("permissions")
    .include("users")
    .all();
  const roleByCode = new Map(existingRoles.map((r) => [r.code, r]));
  const roleIdByCode = new Map<string, number>();

  for (const def of DEFAULT_ROLES) {
    let roleId: number;
    let existingPermIds = new Set<number>();

    const existing = roleByCode.get(def.code);
    if (existing) {
      roleId = existing.id;
      existingPermIds = new Set(existing.permissions.map((rp) => rp.permissionId));
      await db.orm.public.Role.where({ id: existing.id }).update({
        name: def.name,
        description: def.description,
        isSystem: def.isSystem,
      });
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

  // Migrasi user dengan role lama (unit / supervisor / tl) ke role 'leader'
  const leaderRoleId = roleIdByCode.get(DEFAULT_ROLE_CODES.LEADER);
  if (leaderRoleId) {
    const allUserRoles = await db.orm.public.UserRole.all();
    const existingKeys = new Set(
      allUserRoles.map((ur) => `${ur.userId}:${ur.roleId}:${ur.unitId ?? "null"}`)
    );

    for (const legacyRole of existingRoles) {
      if (!LEGACY_ROLE_CODES_TO_LEADER.has(legacyRole.code)) continue;
      for (const ur of legacyRole.users) {
        const targetKey = `${ur.userId}:${leaderRoleId}:${ur.unitId ?? "null"}`;
        if (!existingKeys.has(targetKey)) {
          await db.orm.public.UserRole.create({
            userId: ur.userId,
            roleId: leaderRoleId,
            unitId: ur.unitId,
          });
          existingKeys.add(targetKey);
        }
        await db.orm.public.UserRole.where({ id: ur.id }).delete();
      }
    }
  }

  // Hapus role legacy jika sudah tidak memiliki user
  const refreshedRoles = await db.orm.public.Role.include("users").all();
  for (const role of refreshedRoles) {
    if (
      LEGACY_ROLE_CODES_UNUSED.has(role.code) &&
      role.users.length === 0
    ) {
      await db.orm.public.Role.where({ id: role.id }).delete();
      console.log(`Removed legacy role: ${role.code}`);
    }
  }

  console.log(`Roles ready: ${roleIdByCode.size} default roles synced.`);
  return roleIdByCode;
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

async function seedPeriods() {
  const existing = await db.orm.public.Period.all();
  const byKey = new Map(existing.map((p) => [`${p.year}-${p.month}`, p]));
  let createdCount = 0;

  for (const p of SEED_PERIODS) {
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
    `Periods ready (Aug 2025 - Dec 2028): ${SEED_PERIODS.length} synced (${createdCount} newly created).`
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
    `KpiDefinitions ready: ${Y2_KPI_DEFINITIONS.length} total (${createdDefs} created, ${updatedDefs} synced).`
  );
}

async function main() {
  try {
    const permissionIdByCode = await seedPermissions();
    const roleIdByCode = await seedRoles(permissionIdByCode);
    await cleanupLegacyDemoSeed();

    const unitIdByCode = await seedUnitGroupsAndUnits();
    const accountResult = await seedRoleAccounts(
      roleIdByCode,
      unitIdByCode,
      Y2_UNITS
    );
    console.log(
      `Role accounts ready: ${accountResult.total} total (${accountResult.created} created, ${accountResult.updated} synced, ${accountResult.removed} legacy removed).`
    );
    await seedPeriods();
    const schemeByCode = await seedScoringSchemes();
    await seedKpiDefinitions(unitIdByCode, schemeByCode);

    const entriesResult = await seedY2KpiEntries();
    console.log(
      `Y2 KPI Entries ready (Aug 2025 - Jul 2026): ${entriesResult.total} total (${entriesResult.created} created, ${entriesResult.updated} updated, ${entriesResult.unchanged} unchanged, ${entriesResult.skipped} skipped).`
    );

    console.log(
      "Database seeding (Y2 NSOC Master Data + Actual Realizations) completed successfully."
    );
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Failed to run database seed:", error);
  process.exit(1);
});
