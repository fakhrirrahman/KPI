import { NotFoundError } from "@/app/api/_http/errors";
import { dashboardRepository } from "@/app/api/dashboard/repository/dashboard.repository";
import type { UserAccess } from "@/lib/auth/rbac";
import {
  summarizeDashboardScore,
  summarizeUnitGroupScore,
  summarizeUnitScore,
  type DashboardScoreSummary,
  type ScoreableKpiEntry,
} from "@/lib/kpi/scoring";

export interface DashboardSummaryResponse {
  period: {
    id: number;
    year: number;
    month: number;
    label: string;
    status: string;
  } | null;
  summary: DashboardScoreSummary;
}

export const dashboardService = {
  async getSummary(
    actor: UserAccess,
    periodId?: number
  ): Promise<DashboardSummaryResponse> {
    const period =
      periodId !== undefined
        ? await dashboardRepository.findPeriodById(periodId)
        : await dashboardRepository.findLatestPeriod();

    if (periodId !== undefined && !period) {
      throw new NotFoundError(`Periode dengan id ${periodId} tidak ditemukan.`);
    }

    const [groups, definitions, entries] = await Promise.all([
      dashboardRepository.findActiveUnitGroupsWithUnits(),
      dashboardRepository.findActiveKpiDefinitions(),
      period ? dashboardRepository.findEntriesByPeriod(period.id) : [],
    ]);

    const kpiCountByUnit = new Map<number, number>();
    for (const def of definitions) {
      kpiCountByUnit.set(def.unitId, (kpiCountByUnit.get(def.unitId) ?? 0) + 1);
    }

    const entriesByUnit = new Map<number, ScoreableKpiEntry[]>();
    for (const entry of entries) {
      const unitId = entry.kpiDefinition?.unitId;
      if (unitId === undefined) continue;
      const list = entriesByUnit.get(unitId) ?? [];
      list.push({
        score: entry.score,
        weightSnapshot: entry.weightSnapshot || entry.kpiDefinition?.weight || 0,
        isChecked: entry.isChecked,
      });
      entriesByUnit.set(unitId, list);
    }

    const groupSummaries = groups
      .map((group) => {
        const activeUnits = group.units
          .filter((unit) => {
            if (!unit.isActive) return false;
            if (actor.hasAllUnitsAccess) return true;
            return actor.allowedUnitIds.includes(unit.id);
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

        const unitSummaries = activeUnits.map((unit) =>
          summarizeUnitScore({
            unitId: unit.id,
            unitCode: unit.code,
            unitName: unit.name,
            unitLevel: unit.level,
            unitGroupId: group.id,
            totalKpis: kpiCountByUnit.get(unit.id) ?? 0,
            entries: entriesByUnit.get(unit.id) ?? [],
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
      })
      .filter((g) => actor.hasAllUnitsAccess || g.unitCount > 0);

    return {
      period: period
        ? {
            id: period.id,
            year: period.year,
            month: period.month,
            label: period.label,
            status: period.status,
          }
        : null,
      summary: summarizeDashboardScore(groupSummaries),
    };
  },
};
