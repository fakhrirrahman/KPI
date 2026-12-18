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
  l1Score: number;
  l2Score: number;
  supportingScore: number;
  filledKpis: number;
}

export interface DashboardRangeMeta {
  startDate: string;
  endDate: string;
  periodCount: number;
  label: string;
}

export interface LevelScoreMeta {
  score: number;
  prevScore: number | null;
  filledKpis: number;
  totalKpis: number;
  unitCount: number;
}

export interface DashboardStatusMix {
  achieved: number;
  onProgress: number;
  notAchieved: number;
  noData: number;
  measured: number;
}

export interface DashboardWatchlistItem {
  entryId: number;
  kpiDefinitionId: number;
  code: string;
  metric: string;
  description: string | null;
  scoringCriteria: string | null;
  service: string;
  scope: string;
  target: string;
  actualValue: string | null;
  score: number;
  weight: number;
  achievementStatus: string;
  remark: string | null;
  isChecked: boolean;
  unitId: number;
  unitCode: string;
  unitName: string;
  unitLevel: string;
  periodId: number;
  periodLabel: string;
}

export interface DashboardPeriodOption {
  id: number;
  year: number;
  month: number;
  label: string;
  status: string;
}

export interface DashboardSummaryResponse {
  period: DashboardPeriodOption | null;
  availablePeriods: DashboardPeriodOption[];
  range: DashboardRangeMeta;
  summary: DashboardScoreSummary;
  overallPrevScore: number | null;
  levels: {
    l1: LevelScoreMeta;
    l2: LevelScoreMeta;
  };
  statusMix: DashboardStatusMix;
  watchlist: DashboardWatchlistItem[];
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

function computeLevelAverage(
  summary: DashboardScoreSummary,
  level: "L1" | "L2"
): { score: number; filledKpis: number; totalKpis: number; unitCount: number } {
  const matchingUnits = summary.groups.flatMap((g) =>
    g.units.filter((u) => u.unitLevel.toUpperCase() === level)
  );
  const scoredUnits = matchingUnits.filter((u) => u.filledKpis > 0);
  const score =
    scoredUnits.length > 0
      ? roundScore(
          scoredUnits.reduce((sum, u) => sum + u.weightedScore, 0) /
            scoredUnits.length
        )
      : 0;
  return {
    score,
    filledKpis: matchingUnits.reduce((sum, u) => sum + u.filledKpis, 0),
    totalKpis: matchingUnits.reduce((sum, u) => sum + u.totalKpis, 0),
    unitCount: matchingUnits.length,
  };
}

export const dashboardService = {
  async getSummary(
    actor: UserAccess,
    options?: DashboardSummaryOptions | number
  ): Promise<DashboardSummaryResponse> {
    const opts: DashboardSummaryOptions =
      typeof options === "number" ? { periodId: options } : (options ?? {});

    const [allPeriods, groups, definitions] = await Promise.all([
      dashboardRepository.findAllPeriods().catch(() => []),
      dashboardRepository.findActiveUnitGroupsWithUnits().catch(() => []),
      dashboardRepository.findActiveKpiDefinitions().catch(() => []),
    ]);

    let startDate: string;
    let endDate: string;
    let matchedPeriods = allPeriods;
    let allEntries: Awaited<
      ReturnType<typeof dashboardRepository.findEntriesByPeriodIds>
    > = [];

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

      const periodIdsToFetch = matchedPeriods.map((p) => p.id);
      if (matchedPeriods.length === 1) {
        const idx = allPeriods.findIndex((p) => p.id === matchedPeriods[0]!.id);
        if (idx > 0) periodIdsToFetch.push(allPeriods[idx - 1]!.id);
      }
      allEntries = await dashboardRepository
        .findEntriesByPeriodIds(periodIdsToFetch)
        .catch(() => []);
    } else if (opts.periodId !== undefined) {
      const targetIdx = allPeriods.findIndex((p) => p.id === opts.periodId);
      const target = targetIdx >= 0 ? allPeriods[targetIdx] : undefined;
      if (!target) {
        throw new NotFoundError(
          `Periode dengan id ${opts.periodId} tidak ditemukan.`
        );
      }
      startDate = firstDayOfMonth(target.year, target.month);
      endDate = lastDayOfMonth(target.year, target.month);
      matchedPeriods = [target];

      const periodIdsToFetch =
        targetIdx > 0
          ? [target.id, allPeriods[targetIdx - 1]!.id]
          : [target.id];
      allEntries = await dashboardRepository
        .findEntriesByPeriodIds(periodIdsToFetch)
        .catch(() => []);
    } else if (allPeriods.length > 0) {
      const nowYear = new Date().getFullYear();
      const currentYearPeriods = allPeriods.filter((p) => p.year === nowYear);
      const candidatePeriods =
        currentYearPeriods.length > 0
          ? currentYearPeriods
          : allPeriods.slice(-12);

      allEntries = await dashboardRepository
        .findEntriesByPeriodIds(candidatePeriods.map((p) => p.id))
        .catch(() => []);

      matchedPeriods = candidatePeriods;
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

    const defById = new Map(definitions.map((d) => [d.id, d] as const));
    const kpiCountByUnit = new Map<number, number>();
    for (const def of definitions) {
      kpiCountByUnit.set(def.unitId, (kpiCountByUnit.get(def.unitId) ?? 0) + 1);
    }

    const entriesByPeriod = new Map<
      number,
      Map<number, ScoreableKpiEntry[]>
    >();
    for (const entry of allEntries) {
      const def = defById.get(entry.kpiDefinitionId);
      const unitId = def?.unitId;
      if (unitId === undefined) continue;

      let periodMap = entriesByPeriod.get(entry.periodId);
      if (!periodMap) {
        periodMap = new Map();
        entriesByPeriod.set(entry.periodId, periodMap);
      }

      const list = periodMap.get(unitId) ?? [];
      list.push({
        score: entry.score,
        weightSnapshot: entry.weightSnapshot || def?.weight || 0,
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
      .filter(
        ({ activeUnits }) => actor.hasAllUnitsAccess || activeUnits.length > 0
      );

    const scopedUnitById = new Map(
      scopedGroups.flatMap(({ activeUnits }) =>
        activeUnits.map((u) => [u.id, u] as const)
      )
    );
    const periodById = new Map(allPeriods.map((p) => [p.id, p] as const));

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

    const periodSummaries = matchedPeriods.map((p) => {
      const pSummary = computeSummaryForPeriod(p.id);
      return {
        period: p,
        summary: pSummary,
        l1: computeLevelAverage(pSummary, "L1"),
        l2: computeLevelAverage(pSummary, "L2"),
      };
    });

    const spansMultipleYears =
      new Set(matchedPeriods.map((p) => p.year)).size > 1;

    const monthlyTrend: MonthlyTrendPoint[] = periodSummaries.map(
      ({ period: p, summary: pSummary, l1, l2 }) => {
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
          l1Score: l1.score,
          l2Score: l2.score,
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

    // Previous period comparison (for single period: look up chronologically prior period; for multi-period: second-to-last filled period)
    let overallPrevScore: number | null = null;
    let l1PrevScore: number | null = null;
    let l2PrevScore: number | null = null;

    if (matchedPeriods.length === 1) {
      const currentPeriod = matchedPeriods[0]!;
      const idx = allPeriods.findIndex((p) => p.id === currentPeriod.id);
      if (idx > 0) {
        const prevPeriod = allPeriods[idx - 1]!;
        const prevSummary = computeSummaryForPeriod(prevPeriod.id);
        if (prevSummary.filledKpis > 0) {
          overallPrevScore = prevSummary.totalScore;
          const prevL1 = computeLevelAverage(prevSummary, "L1");
          const prevL2 = computeLevelAverage(prevSummary, "L2");
          l1PrevScore = prevL1.filledKpis > 0 ? prevL1.score : null;
          l2PrevScore = prevL2.filledKpis > 0 ? prevL2.score : null;
        }
      }
    } else {
      const filledTrend = monthlyTrend.filter((pt) => pt.filledKpis > 0);
      if (filledTrend.length >= 2) {
        const prevPt = filledTrend[filledTrend.length - 2]!;
        overallPrevScore = prevPt.totalScore;
        l1PrevScore = prevPt.l1Score;
        l2PrevScore = prevPt.l2Score;
      }
    }

    const l1Now = computeLevelAverage(summary, "L1");
    const l2Now = computeLevelAverage(summary, "L2");

    // Status Mix & Watchlist from real scoped KpiEntry records in matched periods
    const matchedPeriodIds = new Set(matchedPeriods.map((p) => p.id));
    const scopedMatchedEntries = allEntries.filter((entry) => {
      if (!matchedPeriodIds.has(entry.periodId)) return false;
      const unitId = defById.get(entry.kpiDefinitionId)?.unitId;
      return unitId !== undefined && scopedUnitById.has(unitId);
    });

    let achieved = 0;
    let onProgress = 0;
    let notAchieved = 0;
    let naEntries = 0;

    for (const entry of scopedMatchedEntries) {
      switch (entry.achievementStatus) {
        case "ACHIEVED":
          achieved++;
          break;
        case "NOT_ACHIEVED":
          notAchieved++;
          break;
        case "NA":
          naEntries++;
          break;
        default:
          onProgress++;
          break;
      }
    }

    const unfilledSlots = Math.max(0, summary.totalKpis - summary.filledKpis);
    const statusMix: DashboardStatusMix = {
      achieved,
      onProgress,
      notAchieved,
      noData: naEntries + unfilledSlots,
      measured: achieved + onProgress + notAchieved,
    };

    // Deduplicate by kpiDefinitionId keeping latest period for watchlist
    const latestEntryByDef = new Map<number, (typeof scopedMatchedEntries)[number]>();
    for (const entry of scopedMatchedEntries) {
      const existing = latestEntryByDef.get(entry.kpiDefinitionId);
      const curPeriod = periodById.get(entry.periodId);
      const prevPeriod = existing ? periodById.get(existing.periodId) : null;
      const curKey = curPeriod ? monthKey(curPeriod.year, curPeriod.month) : 0;
      const prevKey = prevPeriod
        ? monthKey(prevPeriod.year, prevPeriod.month)
        : -1;
      if (!existing || curKey >= prevKey) {
        latestEntryByDef.set(entry.kpiDefinitionId, entry);
      }
    }

    const severityRank = (status: string): number => {
      if (status === "NOT_ACHIEVED") return 0;
      if (status === "ON_PROGRESS") return 1;
      return 2;
    };

    const computeAchievementPct = (
      entry: (typeof scopedMatchedEntries)[number]
    ): number => {
      const def = defById.get(entry.kpiDefinitionId);
      const weight = entry.weightSnapshot || def?.weight || 0;
      if (weight > 0) {
        return roundScore(Math.min(100, (entry.score / weight) * 100), 1);
      }
      return roundScore(Math.min(100, entry.score), 1);
    };

    const watchlist: DashboardWatchlistItem[] = Array.from(
      latestEntryByDef.values()
    )
      .filter(
        (entry) =>
          entry.achievementStatus === "NOT_ACHIEVED" ||
          entry.achievementStatus === "ON_PROGRESS" ||
          (entry.achievementStatus !== "NA" &&
            computeAchievementPct(entry) < 95)
      )
      .sort(
        (a, b) =>
          severityRank(a.achievementStatus) -
            severityRank(b.achievementStatus) ||
          computeAchievementPct(a) - computeAchievementPct(b)
      )
      .slice(0, 10)
      .map((entry) => {
        const def = defById.get(entry.kpiDefinitionId)!;
        const unit = scopedUnitById.get(def.unitId);
        const periodInfo = periodById.get(entry.periodId);
        return {
          entryId: entry.id,
          kpiDefinitionId: entry.kpiDefinitionId,
          code: def.code,
          metric: def.metric,
          description: def.description,
          scoringCriteria: def.scoringCriteria,
          service: def.service,
          scope: def.scope,
          target: def.target,
          actualValue: entry.actualValue,
          score: computeAchievementPct(entry),
          weight: entry.weightSnapshot || def.weight,
          achievementStatus: entry.achievementStatus,
          remark: entry.remark,
          isChecked: entry.isChecked,
          unitId: def.unitId,
          unitCode: unit?.code ?? "-",
          unitName: unit?.name ?? "-",
          unitLevel: unit?.level ?? "-",
          periodId: entry.periodId,
          periodLabel: periodInfo?.label ?? "-",
        };
      });

    const latestMatched =
      matchedPeriods.length > 0
        ? matchedPeriods[matchedPeriods.length - 1]!
        : null;

    const rangeLabel =
      matchedPeriods.length === 1
        ? matchedPeriods[0]!.label
        : `${formatShortDateId(startDate)} - ${formatShortDateId(endDate)}`;

    const availablePeriods: DashboardPeriodOption[] = [...allPeriods]
      .reverse()
      .map((p) => ({
        id: p.id,
        year: p.year,
        month: p.month,
        label: p.label,
        status: p.status,
      }));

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
      availablePeriods,
      range: {
        startDate,
        endDate,
        periodCount: matchedPeriods.length,
        label: rangeLabel,
      },
      summary,
      overallPrevScore,
      levels: {
        l1: { ...l1Now, prevScore: l1PrevScore },
        l2: { ...l2Now, prevScore: l2PrevScore },
      },
      statusMix,
      watchlist,
      monthlyTrend,
    };
  },
};
