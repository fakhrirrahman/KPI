import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS, userNotificationsTag } from "@/lib/cache/tags";
import { db } from "@/lib/db/prisma";

export async function getCachedPeriods() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.PERIODS);

  const rows = await db.orm.public.Period.all();
  return rows.sort((a, b) => a.year - b.year || a.month - b.month);
}

export async function getCachedUnitGroupsWithUnits() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.UNIT_GROUPS, CACHE_TAGS.UNITS);

  const groups = await db.orm.public.UnitGroup.include("units").all();
  return groups.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

export async function getCachedUnitsWithRelations() {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    CACHE_TAGS.UNITS,
    CACHE_TAGS.UNIT_GROUPS,
    CACHE_TAGS.KPI_DEFINITIONS
  );

  const units = await db.orm.public.Unit.include("unitGroup")
    .include("kpiDefinitions")
    .all();
  return units.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

export async function getCachedScoringSchemesWithRelations() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.SCORING_SCHEMES, CACHE_TAGS.KPI_DEFINITIONS);

  const rows = await db.orm.public.ScoringScheme.include("tiers")
    .include("kpiDefinitions")
    .all();
  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

export async function getCachedKpiDefinitionsWithRelations() {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    CACHE_TAGS.KPI_DEFINITIONS,
    CACHE_TAGS.UNITS,
    CACHE_TAGS.SCORING_SCHEMES
  );

  const rows = await db.orm.public.KpiDefinition.include("unit")
    .include("scoringScheme", (scheme) => scheme.include("tiers"))
    .all();
  return rows.sort(
    (a, b) => a.unitId - b.unitId || a.sortOrder - b.sortOrder || a.id - b.id
  );
}

export interface SlimKpiEntryRow {
  id: number;
  kpiDefinitionId: number;
  periodId: number;
  actualValue: string | null;
  score: number;
  weightSnapshot: number;
  achievementStatus: string;
  remark: string | null;
  status: string;
  isChecked: boolean;
}

async function fetchSlimKpiEntriesByKey(
  sortedIdsKey: string
): Promise<SlimKpiEntryRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.KPI_ENTRIES);

  if (!sortedIdsKey) return [];
  const periodIds = sortedIdsKey.split(",").map(Number);

  return db.orm.public.KpiEntry.where((e) => e.periodId.in(periodIds))
    .select(
      "id",
      "kpiDefinitionId",
      "periodId",
      "actualValue",
      "score",
      "weightSnapshot",
      "achievementStatus",
      "remark",
      "status",
      "isChecked"
    )
    .all();
}

export async function getCachedSlimKpiEntriesByPeriodIds(
  periodIds: number[]
): Promise<SlimKpiEntryRow[]> {
  if (periodIds.length === 0) return [];
  const sortedUnique = Array.from(new Set(periodIds)).sort((a, b) => a - b);
  return fetchSlimKpiEntriesByKey(sortedUnique.join(","));
}

export async function getCachedAllSlimKpiEntries(): Promise<SlimKpiEntryRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.KPI_ENTRIES);

  return db.orm.public.KpiEntry.select(
    "id",
    "kpiDefinitionId",
    "periodId",
    "actualValue",
    "score",
    "weightSnapshot",
    "achievementStatus",
    "remark",
    "status",
    "isChecked"
  ).all();
}

export async function getCachedPendingCoachingApprovalsCount(): Promise<number> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.COACHING);

  const result = await db.orm.public.CoachingCase.where({
    status: "WAIT_APPROVAL",
  }).aggregate((agg) => ({ total: agg.count() }));

  return Number(result.total ?? 0);
}

export async function getCachedCoachingCasesWithRelations() {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    CACHE_TAGS.COACHING,
    CACHE_TAGS.PERSONNEL,
    CACHE_TAGS.KPI_DEFINITIONS,
    CACHE_TAGS.PERIODS,
    CACHE_TAGS.UNITS
  );

  const rows = await db.orm.public.CoachingCase.include("personnel", (p) =>
    p.include("unit")
  )
    .include("kpiDefinition", (k) => k.include("unit"))
    .include("period")
    .include("createdBy")
    .include("proposedBy")
    .include("approvedBy")
    .include("commitmentBy")
    .all();

  return rows.sort((a, b) => b.id - a.id);
}

export async function getCachedPersonnelWithRelations() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.PERSONNEL, CACHE_TAGS.COACHING, CACHE_TAGS.UNITS);

  const rows = await db.orm.public.Personnel.include("unit")
    .include("coachingCases")
    .all();

  return rows.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
}

export async function getCachedActiveLeadersWithNik() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.USER_ACCESS);

  const users = await db.orm.public.User.include("roles", (ur) =>
    ur.include("role")
  ).all();

  return users
    .filter((u) => u.isActive && u.nik)
    .map((u) => ({
      id: u.id,
      nik: u.nik!,
      name: u.name ?? u.email,
      roleCodes: u.roles
        .map((ur) => ur.role?.code)
        .filter((code): code is string => Boolean(code)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getCachedDetailedKpiEntries(periodId?: number) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CACHE_TAGS.KPI_ENTRIES);

  const query =
    periodId !== undefined
      ? db.orm.public.KpiEntry.where({ periodId })
      : db.orm.public.KpiEntry;

  return query
    .select(
      "id",
      "kpiDefinitionId",
      "periodId",
      "actualValue",
      "score",
      "weightSnapshot",
      "achievementStatus",
      "remark",
      "status",
      "isChecked",
      "reviewNote",
      "checkedById",
      "checkedAt",
      "createdById",
      "updatedById",
      "createdAt",
      "updatedAt"
    )
    .all();
}

export async function getCachedUnreadNotificationCount(
  userId: number
): Promise<number> {
  "use cache";
  cacheLife("minutes");
  cacheTag(userNotificationsTag(userId));

  const res = await db.orm.public.Notification.where({
    userId,
    isRead: false,
  }).aggregate((agg) => ({ total: agg.count() }));

  return Number(res.total ?? 0);
}
