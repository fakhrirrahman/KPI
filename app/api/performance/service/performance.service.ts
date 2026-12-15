import {
  buildMockPerformanceDataset,
  statusFromAchievement,
} from "@/app/api/performance/service/performance.mock";
import type {
  KpiMonthlyPoint,
  MonthlyPeriodItem,
  PerformanceDataset,
  PerformanceKpiRow,
} from "@/app/api/performance/service/performance.types";
import type { UserAccess } from "@/lib/auth/rbac";
import { db } from "@/lib/db/prisma";
import { parseNumericActual, roundScore } from "@/lib/kpi/scoring";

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

export const performanceService = {
  async getMonthlyDataset(actor: UserAccess): Promise<PerformanceDataset> {
    try {
      const [periods, definitions, entries] = await Promise.all([
        db.orm.public.Period.all(),
        db.orm.public.KpiDefinition.include("unit")
          .include("scoringScheme")
          .all(),
        db.orm.public.KpiEntry.all(),
      ]);

      if (entries.length === 0 || definitions.length === 0 || periods.length === 0) {
        return buildMockPerformanceDataset();
      }

      const sortedPeriods = [...periods].sort(
        (a, b) => a.year - b.year || a.month - b.month
      );
      const latestYear = sortedPeriods[sortedPeriods.length - 1]!.year;
      const yearPeriods = sortedPeriods.filter((p) => p.year === latestYear);

      const periodItems: MonthlyPeriodItem[] = yearPeriods.map((p) => ({
        key: `${p.year}-${String(p.month).padStart(2, "0")}`,
        year: p.year,
        month: p.month,
        label: p.label,
        shortLabel: MONTHS_SHORT[p.month - 1] ?? `B${p.month}`,
      }));

      const periodKeyById = new Map<number, MonthlyPeriodItem>(
        yearPeriods.map((p, idx) => [p.id, periodItems[idx]!])
      );

      const entryMap = new Map<string, (typeof entries)[number]>();
      for (const e of entries) {
        const pItem = periodKeyById.get(e.periodId);
        if (!pItem) continue;
        entryMap.set(`${e.kpiDefinitionId}:${pItem.key}`, e);
      }

      const scopedDefs = definitions
        .filter((d) => d.isActive)
        .filter((d) =>
          actor.hasAllUnitsAccess
            ? true
            : actor.allowedUnitIds.includes(d.unitId)
        )
        .filter((d) => d.unit?.level === "L1" || d.unit?.level === "L2")
        .sort((a, b) => a.unitId - b.unitId || a.sortOrder - b.sortOrder);

      if (scopedDefs.length === 0) {
        return buildMockPerformanceDataset();
      }

      const kpis: PerformanceKpiRow[] = scopedDefs.map((def) => {
        const unitType = inferUnitType(def.scoringScheme?.valueType, def.target);
        const direction = inferDirection(
          def.scoringScheme?.direction,
          unitType
        );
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

          const maxWeight = entry.weightSnapshot > 0 ? entry.weightSnapshot : def.weight;
          const achievementPct =
            maxWeight > 0
              ? roundScore(Math.min(100, (entry.score / maxWeight) * 100), 1)
              : roundScore(Math.min(100, entry.score), 1);

          const actualDisplay =
            entry.actualValue?.trim() || `${achievementPct}%`;
          const numericValue = parseNumericActual(actualDisplay);

          monthly[pItem.key] = {
            periodKey: pItem.key,
            shortLabel: pItem.shortLabel,
            label: pItem.label,
            actualDisplay,
            compactDisplay: actualDisplay.slice(0, 8),
            numericValue,
            achievementPct,
            status: statusFromAchievement(achievementPct),
          };
        }

        return {
          id: def.code,
          level: def.unit?.level === "L1" ? "L1" : "L2",
          dept: def.unit?.name ?? `Unit #${def.unitId}`,
          service: def.service,
          scope: def.scope,
          metric: def.metric,
          description: def.description ?? "",
          target: def.target,
          weight: def.weight,
          unitType,
          direction,
          targetNumeric: parseNumericActual(def.target),
          sourceData: def.sourceData ?? "Ticketing System",
          criteria: def.scoringCriteria ?? "-",
          periodMeasurement: "Monthly",
          monthly,
        };
      });

      return {
        isMockData: false,
        year: latestYear,
        periods: periodItems,
        latestPeriodKey: periodItems[periodItems.length - 1]!.key,
        kpis,
      };
    } catch {
      return buildMockPerformanceDataset();
    }
  },
};
