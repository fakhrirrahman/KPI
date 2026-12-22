import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache/tags";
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
