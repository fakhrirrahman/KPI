"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Calendar, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  PerformanceDataset,
  PerformanceKpiRow,
  ScorecardStatus,
} from "@/app/api/performance/service/performance.types";
import { Input } from "@/components/ui/input";

const PerformanceKpiDrawer = dynamic(
  () =>
    import("@/components/features/performance/PerformanceKpiDrawer").then(
      (mod) => mod.PerformanceKpiDrawer
    ),
  { ssr: false }
);
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/ui/table-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";

interface TrendHeatmapWorkspaceProps {
  dataset: PerformanceDataset;
  canManageKpi?: boolean;
  canInputKpi?: boolean;
}

const DEPT_PALETTE = [
  "#E4002B",
  "#F59E0B",
  "#3B82F6",
  "#10B981",
  "#A855F7",
  "#06B6D4",
  "#F97316",
  "#EC4899",
  "#14B8A6",
  "#6366F1",
  "#84CC16",
  "#EF4444",
  "#0EA5E9",
  "#EAB308",
  "#8B5CF6",
  "#22C55E",
  "#FB7185",
] as const;

function formatCleanUnitLabel(dept: string, level: string): string {
  const trimmed = dept.trim();
  const upper = trimmed.toUpperCase();
  if (upper.startsWith("L1 ") || upper.startsWith("L2 ")) {
    return trimmed;
  }
  return `${trimmed} (${level})`;
}

interface TrendSeriesMeta {
  key: string;
  label: string;
  level: "L1" | "L2" | "SUPPORTING";
  color: string;
  latestScore: number | null;
}

interface TooltipPayloadItem {
  dataKey?: string | number;
  name?: string;
  value?: number | null;
  color?: string;
  payload?: { label?: string; month?: string };
}

interface CustomTrendTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function TrendTooltipContent({
  active,
  payload,
  label,
}: CustomTrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const validItems = payload
    .filter(
      (item): item is TooltipPayloadItem & { value: number } =>
        typeof item.value === "number" && Number.isFinite(item.value)
    )
    .sort((a, b) => a.value - b.value);

  if (validItems.length === 0) return null;

  const fullLabel = validItems[0]?.payload?.label || label || "";
  const useTwoCols = validItems.length > 6;

  return (
    <div
      className={`rounded-xl border border-border bg-popover/95 px-3.5 py-2.5 text-popover-foreground shadow-xl backdrop-blur-xs ${
        useTwoCols ? "w-[440px] max-w-[82vw]" : "w-[240px]"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-border/70 pb-1.5">
        <span className="text-xs font-semibold text-foreground">
          {fullLabel}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {validItems.length} unit
        </span>
      </div>

      <div
        className={
          useTwoCols
            ? "grid grid-cols-2 gap-x-5 gap-y-1"
            : "flex flex-col gap-1"
        }
      >
        {validItems.map((item) => {
          const scoreClass =
            item.value >= 95
              ? "text-[var(--pulse-ok-text)]"
              : item.value >= 85
                ? "text-[var(--pulse-warn-text)]"
                : "text-[var(--pulse-bad-text)]";

          return (
            <div
              key={String(item.dataKey ?? item.name)}
              className="flex min-w-0 items-center justify-between gap-2 text-[11.5px]"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-foreground/90">{item.name}</span>
              </span>
              <span
                className={`shrink-0 font-mono text-[11.5px] font-semibold tabular-nums ${scoreClass}`}
              >
                {item.value.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function heatCellClass(status: ScorecardStatus): string {
  switch (status) {
    case "ok":
      return "bg-[var(--pulse-ok-bg)] text-[var(--pulse-ok-text)] ring-1 ring-inset ring-[var(--pulse-ok)]/25 font-semibold";
    case "warn":
      return "bg-[var(--pulse-warn-bg)] text-[var(--pulse-warn-text)] ring-1 ring-inset ring-[var(--pulse-warn)]/25 font-semibold";
    case "bad":
      return "bg-[var(--pulse-bad-bg)] text-[var(--pulse-bad-text)] ring-1 ring-inset ring-[var(--pulse-bad)]/25 font-bold";
    default:
      return "bg-[var(--pulse-na-bg)] text-[var(--pulse-na-text)]";
  }
}

interface DepartmentTrendChartProps {
  chartData: Array<Record<string, string | number | null>>;
  series: TrendSeriesMeta[];
  focusedKey: string | null;
  onToggleFocus: (key: string) => void;
  onResetFocus: () => void;
}

const DepartmentTrendChart = React.memo(function DepartmentTrendChart({
  chartData,
  series,
  focusedKey,
  onToggleFocus,
  onResetFocus,
}: DepartmentTrendChartProps) {
  const { yMin, yTicks } = React.useMemo(() => {
    let minVal = 100;
    for (const point of chartData) {
      for (const s of series) {
        if (focusedKey && s.key !== focusedKey) continue;
        const v = point[s.key];
        if (typeof v === "number" && v < minVal) {
          minVal = v;
        }
      }
    }
    const floor =
      minVal < 70 ? Math.max(0, Math.floor(minVal / 10) * 10 - 10) : 70;
    const step = floor <= 50 ? 25 : 10;
    const ticks: number[] = [];
    for (let t = floor; t <= 100; t += step) {
      ticks.push(t);
    }
    if (ticks[ticks.length - 1] !== 100) {
      ticks.push(100);
    }
    return { yMin: floor, yTicks: ticks };
  }, [chartData, series, focusedKey]);

  const visibleSeries = React.useMemo(
    () =>
      focusedKey ? series.filter((s) => s.key === focusedKey) : series,
    [series, focusedKey]
  );

  return (
    <div className="flex flex-col">
      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--border)"
            />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
              tickMargin={8}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[yMin, 100]}
              ticks={yTicks}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
              tickMargin={6}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<TrendTooltipContent />}
              cursor={{
                stroke: "var(--muted-foreground)",
                strokeWidth: 1,
                strokeDasharray: "4 4",
              }}
              wrapperStyle={{ zIndex: 40, pointerEvents: "none" }}
            />
            {visibleSeries.map((group) => (
              <Line
                key={group.key}
                type="monotone"
                dataKey={group.key}
                name={group.label}
                stroke={group.color}
                strokeWidth={focusedKey === group.key ? 2.8 : 2}
                dot={{ r: focusedKey === group.key ? 3.5 : 2.5, strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Custom Interactive Legend Strip (cleanly separated from SVG plot area) */}
      <div className="mt-4 border-t border-border/70 pt-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-muted-foreground">
            Klik unit untuk fokus pada satu garis tren
          </span>
          {focusedKey && (
            <button
              type="button"
              onClick={onResetFocus}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-[var(--pulse-red-text)] transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RotateCcw aria-hidden="true" className="size-3" />
              Tampilkan semua
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {series.map((group) => {
            const isSelected = focusedKey === group.key;
            const isDimmed = focusedKey !== null && !isSelected;

            return (
              <button
                key={group.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onToggleFocus(group.key)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isSelected
                    ? "border-primary bg-primary/10 font-semibold text-foreground"
                    : isDimmed
                      ? "border-border/50 bg-transparent text-muted-foreground/55 hover:border-border hover:text-foreground"
                      : "border-border/80 bg-muted/25 text-foreground/90 hover:border-border hover:bg-muted/60"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: group.color,
                    opacity: isDimmed ? 0.35 : 1,
                  }}
                />
                <span className="whitespace-nowrap">{group.label}</span>
                {group.latestScore !== null && (
                  <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                    {group.latestScore.toFixed(1)}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export function TrendHeatmapWorkspace({
  dataset,
  canManageKpi = false,
  canInputKpi = false,
}: TrendHeatmapWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isYearPending, startYearTransition] = React.useTransition();

  useRealtimeSync(
    ["kpi-entries", "kpi-definitions", "units", "periods"],
    () => {
      router.refresh();
    }
  );

  const [levelFilter, setLevelFilter] = React.useState<
    "ALL" | "L1" | "L2" | "SUPPORTING"
  >("ALL");
  const [cutoffPeriodKey, setCutoffPeriodKey] = React.useState<string>(
    dataset.latestPeriodKey
  );
  const [search, setSearch] = React.useState("");
  const deferredSearch = React.useDeferredValue(search);
  const [focusedUnitKey, setFocusedUnitKey] = React.useState<string | null>(
    null
  );
  const [activeKpi, setActiveKpi] = React.useState<PerformanceKpiRow | null>(
    null
  );

  const visiblePeriods = React.useMemo(() => {
    const idx = dataset.periods.findIndex((p) => p.key === cutoffPeriodKey);
    if (idx === -1) return dataset.periods;
    return dataset.periods.slice(0, idx + 1);
  }, [dataset.periods, cutoffPeriodKey]);

  const levelKpis = React.useMemo(
    () =>
      dataset.kpis.filter(
        (k) => levelFilter === "ALL" || k.level === levelFilter
      ),
    [dataset.kpis, levelFilter]
  );

  const deptGroups = React.useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        level: "L1" | "L2" | "SUPPORTING";
        kpis: PerformanceKpiRow[];
      }
    >();
    for (const kpi of levelKpis) {
      const key = `${kpi.dept}_${kpi.level}`;
      const existing = map.get(key);
      if (existing) {
        existing.kpis.push(kpi);
      } else {
        map.set(key, {
          key,
          label: formatCleanUnitLabel(kpi.dept, kpi.level),
          level: kpi.level,
          kpis: [kpi],
        });
      }
    }
    return Array.from(map.values());
  }, [levelKpis]);

  const { chartData, activeSeries } = React.useMemo(() => {
    const latestByKey = new Map<string, number | null>();
    const hasAnyData = new Set<string>();

    const points = visiblePeriods.map((p) => {
      const point: Record<string, string | number | null> = {
        month: p.shortLabel,
        label: p.label,
      };
      for (const group of deptGroups) {
        let weightedEarned = 0;
        let totalWeight = 0;
        for (const kpi of group.kpis) {
          const m = kpi.monthly[p.key];
          if (!m || m.achievementPct === null) continue;
          const w = kpi.weight > 0 ? kpi.weight : 1;
          weightedEarned += (m.achievementPct / 100) * w;
          totalWeight += w;
        }
        const score =
          totalWeight > 0
            ? Math.round((weightedEarned / totalWeight) * 10000) / 100
            : null;
        point[group.key] = score;
        if (score !== null) {
          hasAnyData.add(group.key);
          latestByKey.set(group.key, score);
        }
      }
      return point;
    });

    const seriesList: TrendSeriesMeta[] = deptGroups
      .filter((g) => hasAnyData.has(g.key))
      .map((g, idx) => ({
        key: g.key,
        label: g.label,
        level: g.level,
        color: DEPT_PALETTE[idx % DEPT_PALETTE.length]!,
        latestScore: latestByKey.get(g.key) ?? null,
      }));

    return { chartData: points, activeSeries: seriesList };
  }, [visiblePeriods, deptGroups]);

  const effectiveFocusedKey = React.useMemo(
    () =>
      focusedUnitKey && activeSeries.some((s) => s.key === focusedUnitKey)
        ? focusedUnitKey
        : null,
    [focusedUnitKey, activeSeries]
  );

  const handleToggleFocus = React.useCallback((key: string) => {
    setFocusedUnitKey((prev) => (prev === key ? null : key));
  }, []);

  const handleResetFocus = React.useCallback(() => {
    setFocusedUnitKey(null);
  }, []);

  const filteredHeatmapKpis = React.useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return levelKpis.filter((k) => {
      if (!q) return true;
      return (
        k.id.toLowerCase().includes(q) ||
        k.metric.toLowerCase().includes(q) ||
        k.dept.toLowerCase().includes(q) ||
        k.scope.toLowerCase().includes(q)
      );
    });
  }, [levelKpis, deferredSearch]);

  const heatmapPagination = usePagination(filteredHeatmapKpis, 10);

  const presentLevels = React.useMemo(() => {
    const order: Array<"L1" | "L2" | "SUPPORTING"> = ["L1", "L2", "SUPPORTING"];
    const found = new Set(dataset.kpis.map((k) => k.level));
    return order.filter((lv) => found.has(lv));
  }, [dataset.kpis]);

  const scopeLabel = dataset.canViewAllUnits
    ? `Semua Unit (${dataset.units.length})`
    : dataset.units.length > 0
      ? dataset.units.map((u) => u.name).join(", ")
      : "Unit Saya";

  const cutoffLabel =
    dataset.periods.find((p) => p.key === cutoffPeriodKey)?.label ??
    cutoffPeriodKey;

  return (
    <div className="flex flex-col gap-5">
      {dataset.schemaWarning && (
        <div className="pulse-chip-warn flex items-start gap-2.5 rounded-[12px] border border-amber-500/30 px-4 py-3 text-xs font-medium">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{dataset.schemaWarning}</span>
        </div>
      )}

      {/* Top strip: Monthly-only selector + level filter */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-xs font-semibold whitespace-nowrap text-foreground">
            <Calendar
              aria-hidden="true"
              className="size-3.5 shrink-0 text-[var(--pulse-red-text)]"
            />
            {visiblePeriods[0]?.shortLabel} - {cutoffLabel}
          </span>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-xs whitespace-nowrap text-muted-foreground">
            Cakupan: <strong className="text-foreground">{scopeLabel}</strong>
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          {dataset.availableYears.length > 1 && (
            <Select
              value={String(dataset.year)}
              disabled={isYearPending}
              onValueChange={(v) => {
                if (v && Number(v) !== dataset.year) {
                  startYearTransition(() => {
                    router.push(`${pathname}?year=${v}`);
                  });
                }
              }}
            >
              <SelectTrigger
                aria-label="Pilih tahun tren"
                className="h-10 w-28 rounded-[10px] bg-card font-mono"
              >
                <SelectValue>{dataset.year}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                {dataset.availableYears.map((yr) => (
                  <SelectItem key={yr} value={String(yr)}>
                    {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {presentLevels.length > 1 && (
            <div
              role="group"
              aria-label="Filter level"
              className="inline-flex h-10 items-center rounded-[10px] border border-border bg-card p-1"
            >
              {(["ALL", ...presentLevels] as const).map((lv) => {
                const active = levelFilter === lv;
                return (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevelFilter(lv)}
                    className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[var(--pulse-red)] text-white"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {lv === "ALL"
                      ? "Semua"
                      : lv === "SUPPORTING"
                        ? "Supporting"
                        : lv}
                  </button>
                );
              })}
            </div>
          )}

          <Select
            value={cutoffPeriodKey}
            onValueChange={(v) => {
              if (v) setCutoffPeriodKey(v);
            }}
          >
            <SelectTrigger
              aria-label="Batas bulan tren"
              className="h-10 w-52 rounded-[10px] bg-card"
            >
              <SelectValue>s/d {cutoffLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {[...dataset.periods].reverse().map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  s/d {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Card 1: Multi-department Monthly Trend Chart */}
      <div className="pulse-card p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Tren Kinerja Departemen (Bulanan)
            </h2>
            <p className="text-xs text-muted-foreground">
              Perbandingan indeks KPI berbobot bulanan per departemen L1 & L2
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {activeSeries.length} departemen terukur · {visiblePeriods.length}{" "}
            bulan
          </span>
        </div>

        {activeSeries.length === 0 ? (
          <div className="flex h-[220px] flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-border bg-muted/20 p-6 text-center">
            <p className="text-sm font-semibold text-foreground">
              Belum ada data tren KPI bulanan
            </p>
            <p className="max-w-md text-xs text-muted-foreground">
              Unit terdaftar:{" "}
              {dataset.units.length > 0
                ? dataset.units.map((u) => `${u.name} (${u.level})`).join(", ")
                : "Belum ada unit"}
              . Tambahkan Master KPI dan isi realisasi bulanan agar grafik tren
              tampil otomatis.
            </p>
            {(canManageKpi || canInputKpi) && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                {canManageKpi && (
                  <Button
                    nativeButton={false}
                    render={<Link href="/kpi/master" />}
                    className="pulse-btn-primary h-9 rounded-lg border-0 px-3.5 text-xs"
                  >
                    Buka Master KPI
                  </Button>
                )}
                {canInputKpi && (
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={<Link href="/kpi/entries" />}
                    className="h-9 rounded-lg px-3.5 text-xs"
                  >
                    Buka Input KPI
                  </Button>
                )}
              </div>
            )}
          </div>
        ) : (
          <DepartmentTrendChart
            chartData={chartData}
            series={activeSeries}
            focusedKey={effectiveFocusedKey}
            onToggleFocus={handleToggleFocus}
            onResetFocus={handleResetFocus}
          />
        )}
      </div>

      {/* Card 2: Monthly Heatmap Matrix */}
      <div className="pulse-card overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-foreground">
              Heatmap Pencapaian KPI Bulanan
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Klik baris KPI untuk membuka detail grafik tren dan analisis
            </p>
          </div>

          <div className="relative w-full shrink-0 sm:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari KPI di heatmap..."
              aria-label="Cari KPI pada matriks heatmap"
              className="h-10 pl-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-y border-border bg-muted/25 px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[11px] font-semibold text-muted-foreground">
              Keterangan:
            </span>
            <span className="pulse-chip pulse-chip-ok">Tercapai</span>
            <span className="pulse-chip pulse-chip-warn">Di Bawah Target</span>
            <span className="pulse-chip pulse-chip-bad">Tidak Tercapai</span>
            <span className="pulse-chip pulse-chip-na">Tanpa Data</span>
          </div>

          <span className="font-mono text-xs text-muted-foreground">
            {filteredHeatmapKpis.length} KPI · {visiblePeriods.length} Bulan
          </span>
        </div>

        <div className="max-h-[620px] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/35 hover:bg-muted/35">
                <TableHead className="sticky top-0 z-10 bg-muted/95 px-3 py-3 pl-5 text-xs font-semibold text-muted-foreground uppercase backdrop-blur-xs">
                  ID
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-muted/95 px-3 py-3 text-xs font-semibold text-muted-foreground uppercase backdrop-blur-xs">
                  KPI
                </TableHead>
                <TableHead className="sticky top-0 z-10 bg-muted/95 px-3 py-3 text-xs font-semibold text-muted-foreground uppercase backdrop-blur-xs">
                  Target
                </TableHead>
                {visiblePeriods.map((p) => (
                  <TableHead
                    key={p.key}
                    className="sticky top-0 z-10 bg-muted/95 px-2 py-3 text-center font-mono text-xs font-semibold text-muted-foreground uppercase backdrop-blur-xs"
                  >
                    {p.shortLabel}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredHeatmapKpis.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3 + visiblePeriods.length}
                    className="py-12 text-center text-sm text-muted-foreground"
                  >
                    Tidak ada KPI yang sesuai dengan pencarian.
                  </TableCell>
                </TableRow>
              ) : (
                heatmapPagination.items.map((kpi) => (
                  <TableRow
                    key={kpi.id}
                    onClick={() => setActiveKpi(kpi)}
                    className="cursor-pointer transition-colors hover:bg-muted/30"
                  >
                    <TableCell className="px-3 py-3 pl-5 align-middle font-mono text-xs font-semibold whitespace-nowrap text-muted-foreground">
                      {kpi.id}
                    </TableCell>
                    <TableCell className="min-w-[220px] max-w-[280px] px-3 py-3 align-middle whitespace-normal">
                      <p className="text-xs leading-snug font-semibold text-foreground">
                        {kpi.metric}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {kpi.dept} ({kpi.level}) · {kpi.scope}
                      </p>
                    </TableCell>
                    <TableCell className="px-3 py-3 align-middle font-mono text-[11.5px] whitespace-nowrap text-muted-foreground">
                      {kpi.target}
                    </TableCell>
                    {visiblePeriods.map((p) => {
                      const pt = kpi.monthly[p.key];
                      const status = pt?.status ?? "na";
                      const compact = pt?.compactDisplay ?? "·";
                      const tooltipText = pt
                        ? `${p.label}: ${pt.actualDisplay} (${pt.achievementPct !== null ? `${pt.achievementPct}%` : "Tanpa Data"})`
                        : `${p.label}: Tanpa Data`;

                      return (
                        <TableCell
                          key={p.key}
                          title={tooltipText}
                          className="p-1.5 text-center align-middle"
                        >
                          <span
                            className={`${heatCellClass(status)} inline-flex min-w-[46px] items-center justify-center rounded-md px-1.5 py-1.5 font-mono text-[11px] tabular-nums`}
                          >
                            {compact}
                          </span>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {filteredHeatmapKpis.length > 0 && (
          <TablePagination
            page={heatmapPagination.page}
            pageSize={heatmapPagination.pageSize}
            total={heatmapPagination.total}
            totalPages={heatmapPagination.totalPages}
            itemLabel="KPI"
            onPageChange={heatmapPagination.setPage}
            onPageSizeChange={heatmapPagination.setPageSize}
          />
        )}
      </div>

      {activeKpi && (
        <PerformanceKpiDrawer
          kpi={activeKpi}
          periods={visiblePeriods}
          selectedPeriodKey={cutoffPeriodKey}
          onClose={() => setActiveKpi(null)}
        />
      )}
    </div>
  );
}
