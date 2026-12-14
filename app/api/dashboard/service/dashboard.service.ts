import { NotFoundError, BadRequestError } from "@/app/api/_http/errors";
import { dashboardRepository } from "@/app/api/dashboard/repository/dashboard.repository";
import type { UserAccess } from "@/lib/auth/rbac";
import {
  roundScore,
  summarizeDashboardScore,
  summarizeUnitGroupScore,
  summarizeUnitScore,
  type DashboardScoreSummary,
  type ScoreableKpiEntry,
  type UnitScoreSummary,
} from "@/lib/kpi/scoring";

const SHORT_MONTHS_ID = [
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

export interface MonthlyTrendPoint {
  periodId: number;
  year: number;
  month: number;
  shortLabel: string;
  label: string;
  totalScore: number;
  supportingScore: number;
  filledKpis: number;
}

export interface DashboardRangeMeta {
  startDate: string;
  endDate: string;
  periodCount: number;
  label: string;
}

export interface DashboardSummaryResponse {
  period: {
    id: number;
    year: number;
    month: number;
    label: string;
    status: string;
  } | null;
  range: DashboardRangeMeta;
  summary: DashboardScoreSummary;
  monthlyTrend: MonthlyTrendPoint[];
}

export interface DashboardSummaryOptions {
  periodId?: number;
  startDate?: string;
  endDate?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function firstDayOfMonth(year: number, month: number): string {
  return `${year}-${pad2(month)}-01`;
}

function lastDayOfMonth(year: number, month: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad2(month)}-${pad2(lastDay)}`;
}

function monthKey(year: number, month: number): number {
  return year * 12 + month;
}

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const [yStr, mStr] = isoDate.split("-");
  return { year: Number(yStr), month: Number(mStr) };
}

function formatShortDateId(isoDate: string): string {
  const [yStr, mStr, dStr] = isoDate.split("-");
  const m = Number(mStr);
  const shortMonth = SHORT_MONTHS_ID[m - 1] ?? mStr;
  return `${dStr} ${shortMonth} ${yStr}`;
}

export const dashboardService = {
  async getSummary(
    actor: UserAccess,
    options?: DashboardSummaryOptions | number
  ): Promise<DashboardSummaryResponse> {
    const opts: DashboardSummaryOptions =
      typeof options === "number" ? { periodId: options } : (options ?? {});

    const [allPeriods, groups, definitions, allEntries] = await Promise.all([
      dashboardRepository.findAllPeriods(),
      dashboardRepository.findActiveUnitGroupsWithUnits(),
      dashboardRepository.findActiveKpiDefinitions(),
      dashboardRepository.findAllEntriesWithDefinition(),
    ]);

    let startDate: string;
    let endDate: string;
    let matchedPeriods = allPeriods;

    if (opts.startDate || opts.endDate) {
      const fallbackStart =
        allPeriods.length > 0
          ? firstDayOfMonth(allPeriods[0]!.year, allPeriods[0]!.month)
          : (opts.endDate ?? firstDayOfMonth(new Date().getFullYear(), 1));
      const fallbackEnd =
        allPeriods.length > 0
          ? lastDayOfMonth(
              allPeriods[allPeriods.length - 1]!.year,
              allPeriods[allPeriods.length - 1]!.month
            )
          : (opts.startDate ?? lastDayOfMonth(new Date().getFullYear(), 12));

      startDate = opts.startDate ?? fallbackStart;
      endDate = opts.endDate ?? fallbackEnd;

      if (startDate > endDate) {
        throw new BadRequestError(
          "Tanggal mulai tidak boleh lebih besar dari tanggal selesai."
        );
      }

      const startYm = parseYearMonth(startDate);
      const endYm = parseYearMonth(endDate);
      const minKey = monthKey(startYm.year, startYm.month);
      const maxKey = monthKey(endYm.year, endYm.month);

      matchedPeriods = allPeriods.filter((p) => {
        const key = monthKey(p.year, p.month);
        return key >= minKey && key <= maxKey;
      });
    } else if (opts.periodId !== undefined) {
      const target = allPeriods.find((p) => p.id === opts.periodId);
      if (!target) {
        throw new NotFoundError(
          `Periode dengan id ${opts.periodId} tidak ditemukan.`
        );
      }
      startDate = firstDayOfMonth(target.year, target.month);
      endDate = lastDayOfMonth(target.year, target.month);
      matchedPeriods = [target];
    } else if (allPeriods.length > 0) {
      // Default: 12 periode terakhir hingga periode terbaru
      matchedPeriods = allPeriods.slice(-12);
      const first = matchedPeriods[0]!;
      const last = matchedPeriods[matchedPeriods.length - 1]!;
      startDate = firstDayOfMonth(first.year, first.month);
      endDate = lastDayOfMonth(last.year, last.month);
    } else {
      const now = new Date();
      startDate = firstDayOfMonth(now.getFullYear(), now.getMonth() + 1);
      endDate = lastDayOfMonth(now.getFullYear(), now.getMonth() + 1);
      matchedPeriods = [];
    }

    const kpiCountByUnit = new Map<number, number>();
    for (const def of definitions) {
      kpiCountByUnit.set(def.unitId, (kpiCountByUnit.get(def.unitId) ?? 0) + 1);
    }

    const entriesByPeriod = new Map<
      number,
      Map<number, ScoreableKpiEntry[]>
    >();
    for (const entry of allEntries) {
      const unitId = entry.kpiDefinition?.unitId;
      if (unitId === undefined) continue;

      let periodMap = entriesByPeriod.get(entry.periodId);
      if (!periodMap) {
        periodMap = new Map();
        entriesByPeriod.set(entry.periodId, periodMap);
      }

      const list = periodMap.get(unitId) ?? [];
      list.push({
        score: entry.score,
        weightSnapshot:
          entry.weightSnapshot || entry.kpiDefinition?.weight || 0,
        isChecked: entry.isChecked,
      });
      periodMap.set(unitId, list);
    }

    const scopedGroups = groups
      .map((group) => ({
        group,
        activeUnits: group.units
          .filter((unit) => {
            if (!unit.isActive) return false;
            if (actor.hasAllUnitsAccess) return true;
            return actor.allowedUnitIds.includes(unit.id);
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
      }))
      .filter(({ activeUnits }) => actor.hasAllUnitsAccess || activeUnits.length > 0);

    function computeSummaryForPeriod(targetPeriodId: number | null) {
      const unitEntriesMap =
        targetPeriodId !== null
          ? (entriesByPeriod.get(targetPeriodId) ?? new Map())
          : new Map<number, ScoreableKpiEntry[]>();

      const groupSummaries = scopedGroups.map(({ group, activeUnits }) => {
        const unitSummaries = activeUnits.map((unit) =>
          summarizeUnitScore({
            unitId: unit.id,
            unitCode: unit.code,
            unitName: unit.name,
            unitLevel: unit.level,
            unitGroupId: group.id,
            totalKpis: kpiCountByUnit.get(unit.id) ?? 0,
            entries: unitEntriesMap.get(unit.id) ?? [],
          })
        );

        return summarizeUnitGroupScore({
          unitGroupId: group.id,
          code: group.code,
          name: group.name,
          inTotalScore: group.inTotalScore,
          sortOrder: group.sortOrder,
          units: unitSummaries,
        });
      });

      return summarizeDashboardScore(groupSummaries);
    }

    const periodSummaries = matchedPeriods.map((p) => ({
      period: p,
      summary: computeSummaryForPeriod(p.id),
    }));

    const spansMultipleYears =
      new Set(matchedPeriods.map((p) => p.year)).size > 1;

    const monthlyTrend: MonthlyTrendPoint[] = periodSummaries.map(
      ({ period: p, summary: pSummary }) => {
        const shortMonth = SHORT_MONTHS_ID[p.month - 1] ?? `B${p.month}`;
        return {
          periodId: p.id,
          year: p.year,
          month: p.month,
          shortLabel: spansMultipleYears
            ? `${shortMonth} ${String(p.year).slice(-2)}`
            : shortMonth,
          label: p.label,
          totalScore: pSummary.totalScore,
          supportingScore: pSummary.supportingScore,
          filledKpis: pSummary.filledKpis,
        };
      }
    );

    let summary: DashboardScoreSummary;
    if (periodSummaries.length === 0) {
      summary = computeSummaryForPeriod(null);
    } else if (periodSummaries.length === 1) {
      summary = periodSummaries[0]!.summary;
    } else {
      const aggregatedGroups = scopedGroups.map(({ group, activeUnits }) => {
        const aggregatedUnits: UnitScoreSummary[] = activeUnits.map((unit) => {
          const perPeriodUnits = periodSummaries.map(({ period: p }) => {
            const unitEntriesMap = entriesByPeriod.get(p.id);
            return summarizeUnitScore({
              unitId: unit.id,
              unitCode: unit.code,
              unitName: unit.name,
              unitLevel: unit.level,
              unitGroupId: group.id,
              totalKpis: kpiCountByUnit.get(unit.id) ?? 0,
              entries: unitEntriesMap?.get(unit.id) ?? [],
            });
          });

          const totalKpis = perPeriodUnits.reduce(
            (sum, u) => sum + u.totalKpis,
            0
          );
          const filledKpis = perPeriodUnits.reduce(
            (sum, u) => sum + u.filledKpis,
            0
          );
          const checkedKpis = perPeriodUnits.reduce(
            (sum, u) => sum + u.checkedKpis,
            0
          );
          const filledPeriods = perPeriodUnits.filter((u) => u.filledKpis > 0);

          const weightedScore =
            filledPeriods.length > 0
              ? roundScore(
                  filledPeriods.reduce((sum, u) => sum + u.weightedScore, 0) /
                    filledPeriods.length
                )
              : 0;
          const totalWeight =
            filledPeriods.length > 0
              ? roundScore(
                  filledPeriods.reduce((sum, u) => sum + u.totalWeight, 0) /
                    filledPeriods.length
                )
              : 0;

          return {
            unitId: unit.id,
            unitCode: unit.code,
            unitName: unit.name,
            unitLevel: unit.level,
            unitGroupId: group.id,
            totalKpis,
            filledKpis,
            checkedKpis,
            completionRate:
              totalKpis > 0 ? roundScore((filledKpis / totalKpis) * 100) : 0,
            checkedRate:
              totalKpis > 0 ? roundScore((checkedKpis / totalKpis) * 100) : 0,
            totalWeight,
            weightedScore,
          };
        });

        return summarizeUnitGroupScore({
          unitGroupId: group.id,
          code: group.code,
          name: group.name,
          inTotalScore: group.inTotalScore,
          sortOrder: group.sortOrder,
          units: aggregatedUnits,
        });
      });

      summary = summarizeDashboardScore(aggregatedGroups);
    }

    const latestMatched =
      matchedPeriods.length > 0
        ? matchedPeriods[matchedPeriods.length - 1]!
        : null;

    const rangeLabel =
      matchedPeriods.length === 1
        ? matchedPeriods[0]!.label
        : `${formatShortDateId(startDate)} - ${formatShortDateId(endDate)}`;

    return {
      period: latestMatched
        ? {
            id: latestMatched.id,
            year: latestMatched.year,
            month: latestMatched.month,
            label: latestMatched.label,
            status: latestMatched.status,
          }
        : null,
      range: {
        startDate,
        endDate,
        periodCount: matchedPeriods.length,
        label: rangeLabel,
      },
      summary,
      monthlyTrend,
    };
  },
};
