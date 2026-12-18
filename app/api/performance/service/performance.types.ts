export type ScorecardStatus = "ok" | "warn" | "bad" | "na";

export interface MonthlyPeriodItem {
  key: string; // e.g. "2026-01"
  year: number;
  month: number;
  label: string; // e.g. "Januari 2026"
  shortLabel: string; // e.g. "Jan"
}

export interface PerformanceUnitItem {
  id: number;
  code: string;
  name: string;
  level: string;
  groupName: string;
}

export interface KpiMonthlyPoint {
  periodKey: string;
  shortLabel: string;
  label: string;
  actualDisplay: string;
  compactDisplay: string;
  numericValue: number | null;
  achievementPct: number | null; // 0..100 or null when no data
  status: ScorecardStatus;
}

export interface PerformanceKpiRow {
  id: string;
  level: "L1" | "L2" | "SUPPORTING";
  unitCode: string;
  dept: string;
  service: string;
  scope: string;
  metric: string;
  description: string;
  target: string;
  weight: number;
  unitType: "pct" | "min" | "hr" | "comp" | "count";
  direction: "higher" | "lower" | "exact";
  targetNumeric: number | null;
  sourceData: string;
  criteria: string;
  periodMeasurement: string;
  monthly: Record<string, KpiMonthlyPoint>;
}

export interface PerformanceDataset {
  schemaWarning?: string | null;
  year: number;
  availableYears: number[];
  canViewAllUnits: boolean;
  periods: MonthlyPeriodItem[];
  latestPeriodKey: string;
  units: PerformanceUnitItem[];
  kpis: PerformanceKpiRow[];
}
