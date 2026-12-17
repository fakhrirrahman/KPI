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
 * Menghitung pencapaian persentase unit dari total skor diperoleh dibagi total bobot.
 * Setiap KPI menghasilkan `score = weight * scoreRatio` (rentang 0..weight).
 */
export function computeWeightedContribution(
  score: number,
  weight: number
): number {
  if (weight <= 0) return 0;
  return (score / weight) * 100;
}

export function summarizeUnitScore(input: UnitScoreInput): UnitScoreSummary {
  const filledKpis = input.entries.length;
  const checkedKpis = input.entries.filter((e) => e.isChecked).length;

  let totalWeight = 0;
  let totalEarnedScore = 0;

  for (const entry of input.entries) {
    totalWeight += entry.weightSnapshot;
    totalEarnedScore += entry.score;
  }

  const weightedScore =
    totalWeight > 0
      ? roundScore(Math.min(100, (totalEarnedScore / totalWeight) * 100))
      : 0;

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
    weightedScore,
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

/* -------------------------------------------------------------------------- */
/* Master Scoring Rules & Evaluator                                           */
/* -------------------------------------------------------------------------- */

export const SCORING_VALUE_TYPES = [
  "PERCENTAGE",
  "DURATION_MIN",
  "DURATION_HR",
  "COMPLIANCE",
  "COUNT",
] as const;

export type ScoringValueType = (typeof SCORING_VALUE_TYPES)[number];

export const SCORING_DIRECTIONS = [
  "HIGHER_BETTER",
  "LOWER_BETTER",
  "EXACT",
] as const;

export type ScoringDirection = (typeof SCORING_DIRECTIONS)[number];

export const SCORING_OPERATORS = [
  "GTE",
  "GT",
  "LTE",
  "LT",
  "BETWEEN",
  "EQ",
  "OPTION",
] as const;

export type ScoringOperator = (typeof SCORING_OPERATORS)[number];

export const SCORING_ACHIEVEMENT_STATUSES = [
  "ACHIEVED",
  "ON_PROGRESS",
  "NOT_ACHIEVED",
] as const;

export type ScoringAchievementStatus =
  (typeof SCORING_ACHIEVEMENT_STATUSES)[number];

export const PERIOD_MEASUREMENTS = [
  "Monthly",
  "Quarter",
  "Per Shift",
  "Semester",
  "On Demand",
] as const;

export type PeriodMeasurement = (typeof PERIOD_MEASUREMENTS)[number];

export const VALUE_TYPE_LABELS: Record<ScoringValueType, string> = {
  PERCENTAGE: "Persentase (%)",
  DURATION_MIN: "Durasi (Menit)",
  DURATION_HR: "Durasi (Jam)",
  COMPLIANCE: "Compliance / Pilihan",
  COUNT: "Jumlah / Deliverable",
};

export const DIRECTION_LABELS: Record<ScoringDirection, string> = {
  HIGHER_BETTER: "Makin tinggi makin baik",
  LOWER_BETTER: "Makin rendah makin baik",
  EXACT: "Cocok pilihan",
};

export const OPERATOR_LABELS: Record<ScoringOperator, string> = {
  GTE: ">= (Minimal)",
  GT: "> (Lebih dari)",
  LTE: "<= (Maksimal)",
  LT: "< (Kurang dari)",
  BETWEEN: "Rentang (Min - Maks)",
  EQ: "= (Sama dengan)",
  OPTION: "Pilihan Teks",
};

export interface ScoringTierRule {
  id?: number;
  label: string;
  operator: string;
  minValue: number | null;
  maxValue: number | null;
  matchText: string | null;
  scoreRatio: number;
  achievementStatus: string;
  sortOrder: number;
}

export interface ScoringSchemeRule {
  id: number;
  code: string;
  name: string;
  valueType: string;
  direction: string;
  unitLabel: string | null;
  tiers: ScoringTierRule[];
}

export interface ScoringEvaluationResult {
  matched: boolean;
  tier: ScoringTierRule | null;
  scoreRatio: number;
  earnedScore: number;
  achievementStatus: "ACHIEVED" | "ON_PROGRESS" | "NOT_ACHIEVED" | "NA";
  numericValue: number | null;
}

export type JsonPrimitive = string | number | boolean | null;
export type JsonSafeValue =
  | JsonPrimitive
  | JsonSafeValue[]
  | { [key: string]: JsonSafeValue };

export function parseNumericActual(
  raw: string | null | undefined
): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, ".");
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeStatus(
  status: string
): "ACHIEVED" | "ON_PROGRESS" | "NOT_ACHIEVED" {
  if (status === "ACHIEVED") return "ACHIEVED";
  if (status === "NOT_ACHIEVED") return "NOT_ACHIEVED";
  return "ON_PROGRESS";
}

function matchesTier(
  tier: ScoringTierRule,
  rawText: string,
  numericValue: number | null
): boolean {
  const op = tier.operator.toUpperCase();

  if (op === "OPTION") {
    const normalizedInput = rawText.trim().toLowerCase();
    const expected = (tier.matchText ?? tier.label).trim().toLowerCase();
    if (!expected) return false;
    return (
      normalizedInput === expected ||
      normalizedInput === tier.label.trim().toLowerCase()
    );
  }

  if (numericValue === null) return false;

  switch (op) {
    case "GTE":
      return tier.minValue !== null && numericValue >= tier.minValue;
    case "GT":
      return tier.minValue !== null && numericValue > tier.minValue;
    case "LTE":
      return tier.maxValue !== null && numericValue <= tier.maxValue;
    case "LT":
      return tier.maxValue !== null && numericValue < tier.maxValue;
    case "BETWEEN":
      return (
        tier.minValue !== null &&
        tier.maxValue !== null &&
        numericValue >= tier.minValue &&
        numericValue <= tier.maxValue
      );
    case "EQ":
      return tier.minValue !== null && numericValue === tier.minValue;
    default:
      return false;
  }
}

export function evaluateScoring(
  scheme: ScoringSchemeRule,
  actualValue: string | null | undefined,
  weight: number
): ScoringEvaluationResult {
  const raw = (actualValue ?? "").trim();
  if (!raw) {
    return {
      matched: false,
      tier: null,
      scoreRatio: 0,
      earnedScore: 0,
      achievementStatus: "ON_PROGRESS",
      numericValue: null,
    };
  }

  const numericValue = parseNumericActual(raw);
  const orderedTiers = [...scheme.tiers].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );

  for (const tier of orderedTiers) {
    if (matchesTier(tier, raw, numericValue)) {
      return {
        matched: true,
        tier,
        scoreRatio: tier.scoreRatio,
        earnedScore: roundScore(weight * tier.scoreRatio),
        achievementStatus: normalizeStatus(tier.achievementStatus),
        numericValue,
      };
    }
  }

  return {
    matched: false,
    tier: null,
    scoreRatio: 0,
    earnedScore: 0,
    achievementStatus: "NOT_ACHIEVED",
    numericValue,
  };
}

export function formatTierCondition(
  tier: Pick<
    ScoringTierRule,
    "label" | "operator" | "minValue" | "maxValue" | "matchText"
  >,
  unitLabel?: string | null
): string {
  const suffix = unitLabel ? (unitLabel === "%" ? "%" : ` ${unitLabel}`) : "";
  switch (tier.operator.toUpperCase()) {
    case "GTE":
      return `>= ${tier.minValue ?? 0}${suffix}`;
    case "GT":
      return `> ${tier.minValue ?? 0}${suffix}`;
    case "LTE":
      return `<= ${tier.maxValue ?? 0}${suffix}`;
    case "LT":
      return `< ${tier.maxValue ?? 0}${suffix}`;
    case "BETWEEN":
      return `${tier.minValue ?? 0} - ${tier.maxValue ?? 0}${suffix}`;
    case "EQ":
      return `= ${tier.minValue ?? 0}${suffix}`;
    case "OPTION":
      return tier.matchText || tier.label;
    default:
      return tier.label;
  }
}

export function summarizeScoringScheme(scheme: ScoringSchemeRule): string {
  const ordered = [...scheme.tiers].sort((a, b) => a.sortOrder - b.sortOrder);
  return ordered
    .map((tier) => {
      const pct = Math.round(tier.scoreRatio * 100);
      const cond =
        tier.operator === "OPTION"
          ? tier.label
          : formatTierCondition(tier, scheme.unitLabel);
      return `${cond} (${pct}%)`;
    })
    .join(" | ");
}

export function buildScoringSnapshot(
  scheme: ScoringSchemeRule,
  actualValue: string | null | undefined,
  weight: number
): JsonSafeValue {
  const evaluation = evaluateScoring(scheme, actualValue, weight);
  return {
    schemeId: scheme.id,
    schemeCode: scheme.code,
    schemeName: scheme.name,
    valueType: scheme.valueType,
    direction: scheme.direction,
    unitLabel: scheme.unitLabel,
    matched: evaluation.matched,
    matchedTierLabel: evaluation.tier?.label ?? null,
    scoreRatio: evaluation.scoreRatio,
    calculatedScore: evaluation.earnedScore,
    tiers: [...scheme.tiers]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((tier) => ({
        label: tier.label,
        operator: tier.operator,
        minValue: tier.minValue,
        maxValue: tier.maxValue,
        matchText: tier.matchText,
        scoreRatio: tier.scoreRatio,
        achievementStatus: tier.achievementStatus,
        sortOrder: tier.sortOrder,
      })),
  };
}
