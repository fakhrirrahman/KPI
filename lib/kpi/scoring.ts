export interface ScoreableKpiEntry {
  score: number;
  weightSnapshot: number;
  isChecked: boolean;
}

export interface UnitScoreInput {
  unitId: number;
  unitCode: string;
  unitName: string;
  unitLevel: string;
  unitGroupId: number;
  totalKpis: number;
  entries: readonly ScoreableKpiEntry[];
}

export interface UnitScoreSummary {
  unitId: number;
  unitCode: string;
  unitName: string;
  unitLevel: string;
  unitGroupId: number;
  totalKpis: number;
  filledKpis: number;
  checkedKpis: number;
  completionRate: number;
  checkedRate: number;
  totalWeight: number;
  weightedScore: number;
}

export interface UnitGroupScoreInput {
  unitGroupId: number;
  code: string;
  name: string;
  inTotalScore: boolean;
  sortOrder: number;
  units: readonly UnitScoreSummary[];
}

export interface UnitGroupScoreSummary {
  unitGroupId: number;
  code: string;
  name: string;
  inTotalScore: boolean;
  sortOrder: number;
  unitCount: number;
  totalKpis: number;
  filledKpis: number;
  checkedKpis: number;
  completionRate: number;
  checkedRate: number;
  averageScore: number;
  units: readonly UnitScoreSummary[];
}

export interface DashboardScoreSummary {
  totalScore: number;
  supportingScore: number;
  totalUnits: number;
  totalKpis: number;
  filledKpis: number;
  checkedKpis: number;
  completionRate: number;
  checkedRate: number;
  groups: UnitGroupScoreSummary[];
}

export function roundScore(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Menghitung kontribusi skor terbobot satu KPI.
 * Bobot disimpan dalam persentase (misal 12.5 berarti 12.5%).
 */
export function computeWeightedContribution(
  score: number,
  weightPercent: number
): number {
  return (score * weightPercent) / 100;
}

export function summarizeUnitScore(input: UnitScoreInput): UnitScoreSummary {
  const filledKpis = input.entries.length;
  const checkedKpis = input.entries.filter((e) => e.isChecked).length;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const entry of input.entries) {
    totalWeight += entry.weightSnapshot;
    weightedSum += computeWeightedContribution(entry.score, entry.weightSnapshot);
  }

  const completionRate =
    input.totalKpis > 0 ? roundScore((filledKpis / input.totalKpis) * 100) : 0;
  const checkedRate =
    input.totalKpis > 0 ? roundScore((checkedKpis / input.totalKpis) * 100) : 0;

  return {
    unitId: input.unitId,
    unitCode: input.unitCode,
    unitName: input.unitName,
    unitLevel: input.unitLevel,
    unitGroupId: input.unitGroupId,
    totalKpis: input.totalKpis,
    filledKpis,
    checkedKpis,
    completionRate,
    checkedRate,
    totalWeight: roundScore(totalWeight),
    weightedScore: roundScore(weightedSum),
  };
}

export function summarizeUnitGroupScore(
  input: UnitGroupScoreInput
): UnitGroupScoreSummary {
  const unitCount = input.units.length;
  const totalKpis = input.units.reduce((sum, u) => sum + u.totalKpis, 0);
  const filledKpis = input.units.reduce((sum, u) => sum + u.filledKpis, 0);
  const checkedKpis = input.units.reduce((sum, u) => sum + u.checkedKpis, 0);

  const activeUnits = input.units.filter((u) => u.totalKpis > 0);
  const averageScore =
    activeUnits.length > 0
      ? roundScore(
          activeUnits.reduce((sum, u) => sum + u.weightedScore, 0) /
            activeUnits.length
        )
      : 0;

  return {
    unitGroupId: input.unitGroupId,
    code: input.code,
    name: input.name,
    inTotalScore: input.inTotalScore,
    sortOrder: input.sortOrder,
    unitCount,
    totalKpis,
    filledKpis,
    checkedKpis,
    completionRate:
      totalKpis > 0 ? roundScore((filledKpis / totalKpis) * 100) : 0,
    checkedRate:
      totalKpis > 0 ? roundScore((checkedKpis / totalKpis) * 100) : 0,
    averageScore,
    units: input.units,
  };
}

export function summarizeDashboardScore(
  groups: UnitGroupScoreSummary[]
): DashboardScoreSummary {
  const sortedGroups = [...groups].sort((a, b) => a.sortOrder - b.sortOrder);

  const includedGroups = sortedGroups.filter(
    (g) => g.inTotalScore && g.totalKpis > 0
  );
  const supportingGroups = sortedGroups.filter(
    (g) => !g.inTotalScore && g.totalKpis > 0
  );

  const totalScore =
    includedGroups.length > 0
      ? roundScore(
          includedGroups.reduce((sum, g) => sum + g.averageScore, 0) /
            includedGroups.length
        )
      : 0;

  const supportingScore =
    supportingGroups.length > 0
      ? roundScore(
          supportingGroups.reduce((sum, g) => sum + g.averageScore, 0) /
            supportingGroups.length
        )
      : 0;

  const totalUnits = sortedGroups.reduce((sum, g) => sum + g.unitCount, 0);
  const totalKpis = sortedGroups.reduce((sum, g) => sum + g.totalKpis, 0);
  const filledKpis = sortedGroups.reduce((sum, g) => sum + g.filledKpis, 0);
  const checkedKpis = sortedGroups.reduce((sum, g) => sum + g.checkedKpis, 0);

  return {
    totalScore,
    supportingScore,
    totalUnits,
    totalKpis,
    filledKpis,
    checkedKpis,
    completionRate:
      totalKpis > 0 ? roundScore((filledKpis / totalKpis) * 100) : 0,
    checkedRate:
      totalKpis > 0 ? roundScore((checkedKpis / totalKpis) * 100) : 0,
    groups: sortedGroups,
  };
}
