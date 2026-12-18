import type {
  KpiMonthlyPoint,
  MonthlyPeriodItem,
  PerformanceDataset,
  PerformanceKpiRow,
  PerformanceUnitItem,
  ScorecardStatus,
} from "@/app/api/performance/service/performance.types";
import type { UserAccess } from "@/lib/auth/rbac";
import { db } from "@/lib/db/prisma";
import {
  getCachedKpiDefinitionsWithRelations,
  getCachedPeriods,
  getCachedUnitsWithRelations,
} from "@/lib/db/queries/master-cache";
import { parseNumericActual, roundScore } from "@/lib/kpi/scoring";

function statusFromAchievement(pct: number | null): ScorecardStatus {
  if (pct === null) return "na";
  if (pct >= 99.5) return "ok";
  if (pct >= 50) return "warn";
  return "bad";
}

const MONTHS_FULL = [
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

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

function buildDefaultYearPeriods(year: number): MonthlyPeriodItem[] {
  return MONTHS_FULL.map((full, idx) => {
    const month = idx + 1;
    return {
      key: `${year}-${String(month).padStart(2, "0")}`,
      year,
      month,
      label: `${full} ${year}`,
      shortLabel: MONTHS_SHORT[idx]!,
    };
  });
}

function inferUnitType(
  valueType?: string | null,
  target?: string | null
): PerformanceKpiRow["unitType"] {
  if (valueType === "PERCENTAGE") return "pct";
  if (valueType === "DURATION_MIN") return "min";
  if (valueType === "DURATION_HR") return "hr";
  if (valueType === "COMPLIANCE") return "comp";
  if (valueType === "COUNT") return "count";

  const t = (target ?? "").toLowerCase();
  if (t.includes("%")) return "pct";
  if (t.includes("min") || t.includes("mnt") || t.includes("menit")) return "min";
  if (t.includes("jam") || t.includes("hour")) return "hr";
  if (t.includes("on time") || t.includes("24x7")) return "comp";
  return "pct";
}

function inferDirection(
  direction?: string | null,
  unitType?: PerformanceKpiRow["unitType"]
): PerformanceKpiRow["direction"] {
  if (direction === "LOWER_BETTER") return "lower";
  if (direction === "EXACT") return "exact";
  if (direction === "HIGHER_BETTER") return "higher";
  if (unitType === "min" || unitType === "hr") return "lower";
  if (unitType === "comp") return "exact";
  return "higher";
}

interface DbDefinitionRow {
  id: number;
  unitId: number;
  code: string;
  service: string;
  scope: string;
  metric: string;
  description: string | null;
  target: string;
  weight: number;
  sourceData: string | null;
  scoringCriteria: string | null;
  sortOrder: number;
  isActive: boolean;
  unit?: { id: number; code: string; name: string; level: string } | null;
  scoringScheme?: {
    valueType: string;
    direction: string;
  } | null;
}

interface DbEntryRow {
  kpiDefinitionId: number;
  periodId: number;
  actualValue: string | null;
  score: number;
  weightSnapshot: number;
  achievementStatus: string;
}

export const performanceService = {
  async getMonthlyDataset(
    actor: UserAccess,
    requestedYear?: number
  ): Promise<PerformanceDataset> {
    let schemaWarning: string | null = null;

    const [rawPeriods, rawUnits, definitions] = await Promise.all([
      getCachedPeriods().catch(() => []),
      getCachedUnitsWithRelations().catch(() => []),
      getCachedKpiDefinitionsWithRelations().catch((): DbDefinitionRow[] => {
        schemaWarning =
          "Tabel atau kolom Master Scoring terbaru belum disinkronkan ke PostgreSQL. Jalankan 'bunx prisma db update' di terminal.";
        return [];
      }),
    ]);

    const canViewAllUnits = actor.hasAllUnitsAccess;

    const scopedUnits: PerformanceUnitItem[] = rawUnits
      .filter((u) => u.isActive)
      .filter((u) =>
        canViewAllUnits ? true : actor.allowedUnitIds.includes(u.id)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((u) => ({
        id: u.id,
        code: u.code,
        name: u.name,
        level: u.level,
        groupName: u.unitGroup?.name ?? "-",
      }));

    const sortedPeriods = [...rawPeriods].sort(
      (a, b) => a.year - b.year || a.month - b.month
    );
    const nowYear = new Date().getFullYear();
    const availableYears = Array.from(
      new Set(sortedPeriods.map((p) => p.year))
    ).sort((a, b) => b - a);
    const activeYear =
      requestedYear !== undefined && availableYears.includes(requestedYear)
        ? requestedYear
        : availableYears.includes(nowYear)
          ? nowYear
          : availableYears[0] ?? nowYear;

    const yearDbPeriods = sortedPeriods.filter((p) => p.year === activeYear);
    const periodItems: MonthlyPeriodItem[] =
      yearDbPeriods.length > 0
        ? yearDbPeriods.map((p) => ({
            key: `${p.year}-${String(p.month).padStart(2, "0")}`,
            year: p.year,
            month: p.month,
            label: p.label,
            shortLabel: MONTHS_SHORT[p.month - 1] ?? `B${p.month}`,
          }))
        : buildDefaultYearPeriods(activeYear);

    const periodKeyById = new Map<number, MonthlyPeriodItem>(
      yearDbPeriods.map((p, idx) => [p.id, periodItems[idx]!])
    );

    const yearPeriodIds = yearDbPeriods.map((p) => p.id);
    const entries: DbEntryRow[] =
      yearPeriodIds.length > 0
        ? await (async () => {
            try {
              return await db.orm.public.KpiEntry.where((e) =>
                e.periodId.in(yearPeriodIds)
              ).all();
            } catch {
              return [];
            }
          })()
        : [];

    const entryMap = new Map<string, DbEntryRow>();
    for (const e of entries) {
      const pItem = periodKeyById.get(e.periodId);
      if (!pItem) continue;
      entryMap.set(`${e.kpiDefinitionId}:${pItem.key}`, e);
    }

    const unitCodeById = new Map(rawUnits.map((u) => [u.id, u.code]));
    const scopedDefs = definitions
      .filter((d) => d.isActive)
      .filter((d) =>
        canViewAllUnits ? true : actor.allowedUnitIds.includes(d.unitId)
      )
      .filter(
        (d) =>
          d.unit?.level === "L1" ||
          d.unit?.level === "L2" ||
          d.unit?.level === "SUPPORTING"
      )
      .sort((a, b) => a.unitId - b.unitId || a.sortOrder - b.sortOrder);

    const kpis: PerformanceKpiRow[] = scopedDefs.map((def) => {
      const unitType = inferUnitType(def.scoringScheme?.valueType, def.target);
      const direction = inferDirection(def.scoringScheme?.direction, unitType);
      const monthly: Record<string, KpiMonthlyPoint> = {};

      for (const pItem of periodItems) {
        const entry = entryMap.get(`${def.id}:${pItem.key}`);
        if (!entry) {
          monthly[pItem.key] = {
            periodKey: pItem.key,
            shortLabel: pItem.shortLabel,
            label: pItem.label,
            actualDisplay: "-",
            compactDisplay: "·",
            numericValue: null,
            achievementPct: null,
            status: "na",
          };
          continue;
        }

        const maxWeight =
          entry.weightSnapshot > 0 ? entry.weightSnapshot : def.weight;
        const achievementPct =
          maxWeight > 0
            ? roundScore(Math.min(100, (entry.score / maxWeight) * 100), 1)
            : roundScore(Math.min(100, entry.score), 1);

        const actualDisplay =
          entry.actualValue?.trim() || `${achievementPct}%`;
        const numericValue = parseNumericActual(
          actualDisplay,
          def.scoringScheme?.valueType,
          def.scoringScheme?.direction
        );
        const targetNum = parseNumericActual(
          def.target,
          def.scoringScheme?.valueType,
          def.scoringScheme?.direction
        );

        const exceedsOrMeetsTarget =
          entry.achievementStatus === "ACHIEVED" ||
          achievementPct >= 99.5 ||
          (numericValue !== null &&
            targetNum !== null &&
            ((direction === "higher" && numericValue >= targetNum) ||
              (direction === "lower" && numericValue <= targetNum)));

        monthly[pItem.key] = {
          periodKey: pItem.key,
          shortLabel: pItem.shortLabel,
          label: pItem.label,
          actualDisplay,
          compactDisplay: actualDisplay.slice(0, 8),
          numericValue,
          achievementPct,
          status: exceedsOrMeetsTarget
            ? "ok"
            : statusFromAchievement(achievementPct),
        };
      }

      return {
        id: def.code,
        level:
          def.unit?.level === "L1"
            ? "L1"
            : def.unit?.level === "SUPPORTING"
              ? "SUPPORTING"
              : "L2",
        unitCode: def.unit?.code ?? unitCodeById.get(def.unitId) ?? "",
        dept: def.unit?.name ?? `Unit #${def.unitId}`,
        service: def.service,
        scope: def.scope,
        metric: def.metric,
        description: def.description ?? "",
        target: def.target,
        weight: def.weight,
        unitType,
        direction,
        targetNumeric: parseNumericActual(
          def.target,
          def.scoringScheme?.valueType,
          def.scoringScheme?.direction
        ),
        sourceData: def.sourceData ?? "-",
        criteria: def.scoringCriteria ?? "-",
        periodMeasurement: "Monthly",
        monthly,
      };
    });

    return {
      schemaWarning,
      year: activeYear,
      availableYears:
        availableYears.length > 0 ? availableYears : [activeYear],
      canViewAllUnits,
      periods: periodItems,
      latestPeriodKey: periodItems[periodItems.length - 1]!.key,
      units: scopedUnits,
      kpis,
    };
  },
};
