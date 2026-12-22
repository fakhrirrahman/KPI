"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Filter,
  Layers,
  Layers2,
  MoreHorizontal,
  RefreshCw,
  Search,
  Star,
  TrendingDown,
} from "lucide-react";
import type {
  DashboardSummaryResponse,
  DashboardWatchlistItem,
} from "@/app/api/dashboard/service/dashboard.service";
import { DashboardDateRangeFilter } from "@/components/features/dashboard/DashboardDateRangeFilter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TablePagination } from "@/components/ui/table-pagination";
import { toast } from "@/components/ui/toast";
import { usePagination } from "@/hooks/use-pagination";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { downloadCsvFile } from "@/lib/csv";

const DashboardCharts = dynamic(
  () =>
    import("@/components/features/dashboard/DashboardCharts").then(
      (mod) => mod.DashboardCharts
    ),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
        <Skeleton className="h-[360px] rounded-2xl lg:col-span-8" />
        <Skeleton className="h-[360px] rounded-2xl lg:col-span-4" />
      </div>
    ),
  }
);

const KpiDetailDrawer = dynamic(
  () =>
    import("@/components/features/dashboard/KpiDetailDrawer").then(
      (mod) => mod.KpiDetailDrawer
    ),
  { ssr: false }
);

const WallboardOverlay = dynamic(
  () =>
    import("@/components/features/dashboard/WallboardOverlay").then(
      (mod) => mod.WallboardOverlay
    ),
  { ssr: false }
);

interface DashboardWorkspaceProps {
  initialData: DashboardSummaryResponse;
  hasAllUnitsAccess: boolean;
  canOpenWallboard?: boolean;
  canInputKpi?: boolean;
  canExport?: boolean;
}

function maturityLabel(score: number): string {
  if (score >= 98) return "Optimal";
  if (score >= 95) return "Unggul";
  if (score >= 90) return "Mapan";
  if (score >= 80) return "Berkembang";
  return "Awal";
}

function scoreStatus(
  score: number,
  hasData: boolean
): "ok" | "warn" | "bad" | "na" {
  if (!hasData) return "na";
  if (score >= 95) return "ok";
  if (score >= 80) return "warn";
  return "bad";
}

function DeltaPill({
  current,
  previous,
  inverted = false,
}: {
  current: number;
  previous: number | null;
  inverted?: boolean;
}) {
  if (previous === null) return null;
  const diff = current - previous;
  const isFlat = Math.abs(diff) < 0.05;
  const isUp = diff > 0;

  const colorClass = inverted
    ? "bg-white/20 text-white"
    : isFlat
      ? "bg-[var(--pulse-na-bg)] text-[var(--pulse-na-text)]"
      : isUp
        ? "bg-[var(--pulse-ok-bg)] text-[var(--pulse-ok-text)]"
        : "bg-[var(--pulse-bad-bg)] text-[var(--pulse-bad-text)]";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums ${colorClass}`}
    >
      <span aria-hidden="true">
        {isFlat ? "=" : isUp ? "+" : "-"}
      </span>
      {Math.abs(diff).toFixed(2)} poin
    </span>
  );
}

function ProgressBar({
  value,
  tone = "brand",
}: {
  value: number;
  tone?: "brand" | "white" | "ok" | "warn" | "bad" | "na";
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const trackCls =
    tone === "white" ? "bg-white/20" : "bg-[var(--pulse-surface-2)]";
  const fillStyle: React.CSSProperties =
    tone === "white"
      ? { width: `${clamped}%`, background: "#FFFFFF" }
      : tone === "ok"
        ? { width: `${clamped}%`, background: "var(--pulse-ok)" }
        : tone === "warn"
          ? { width: `${clamped}%`, background: "var(--pulse-warn)" }
          : tone === "bad"
            ? { width: `${clamped}%`, background: "var(--pulse-bad)" }
            : tone === "na"
              ? { width: `${clamped}%`, background: "var(--pulse-na)" }
              : { width: `${clamped}%`, background: "var(--pulse-grad)" };

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-2 w-full overflow-hidden rounded-full ${trackCls}`}
    >
      <div
        className="h-full rounded-full transition-all duration-300"
        style={fillStyle}
      />
    </div>
  );
}

const MONTH_NAMES_ID = [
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

export function DashboardWorkspace({
  initialData,
  hasAllUnitsAccess,
  canOpenWallboard = false,
  canInputKpi = false,
  canExport = false,
}: DashboardWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = React.useState<DashboardSummaryResponse>(initialData);
  const [startDate, setStartDate] = React.useState<string>(
    initialData.range.startDate
  );
  const [endDate, setEndDate] = React.useState<string>(
    initialData.range.endDate
  );
  const [selectedPeriodId, setSelectedPeriodId] = React.useState<string>(
    initialData.range.periodCount === 1 && initialData.period
      ? String(initialData.period.id)
      : "range"
  );
  const [selectedYear, setSelectedYear] = React.useState<number>(
    () =>
      initialData.period?.year ??
      Number(initialData.range.endDate.slice(0, 4)) ??
      new Date().getFullYear()
  );
  const [activeGroupTab, setActiveGroupTab] = React.useState<string>("all");
  const [unitSearch, setUnitSearch] = React.useState<string>("");
  const deferredUnitSearch = React.useDeferredValue(unitSearch);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [selectedWatchItem, setSelectedWatchItem] =
    React.useState<DashboardWatchlistItem | null>(null);
  const [wallboardOpen, setWallboardOpen] = React.useState(false);
  const summaryCacheRef = React.useRef<Map<string, DashboardSummaryResponse>>(
    new Map([
      [
        `startDate=${initialData.range.startDate}&endDate=${initialData.range.endDate}`,
        initialData,
      ],
    ])
  );
  const abortRef = React.useRef<AbortController | null>(null);
  const isWallboardOpen =
    canOpenWallboard &&
    (wallboardOpen || searchParams.get("wallboard") === "1");

  React.useEffect(() => {
    if (!canOpenWallboard) return;
    const onOpenWallboard = () => setWallboardOpen(true);
    window.addEventListener("pulse:open-wallboard", onOpenWallboard);
    return () =>
      window.removeEventListener("pulse:open-wallboard", onOpenWallboard);
  }, [canOpenWallboard]);

  function handleCloseWallboard() {
    setWallboardOpen(false);
    if (searchParams.get("wallboard") === "1") {
      router.replace("/dashboard", { scroll: false });
    }
  }

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function fetchSummary(params: URLSearchParams, force = false) {
    const cacheKey = params.toString();
    if (!force) {
      const cached = summaryCacheRef.current.get(cacheKey);
      if (cached) {
        abortRef.current?.abort();
        setErrorMessage(null);
        setData(cached);
        setStartDate(cached.range.startDate);
        setEndDate(cached.range.endDate);
        return;
      }
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/dashboard/summary?${cacheKey}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: DashboardSummaryResponse;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal memuat ringkasan KPI.");
      }
      summaryCacheRef.current.set(cacheKey, json.data);
      summaryCacheRef.current.set(
        `startDate=${json.data.range.startDate}&endDate=${json.data.range.endDate}`,
        json.data
      );
      setData(json.data);
      setStartDate(json.data.range.startDate);
      setEndDate(json.data.range.endDate);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      const msg =
        error instanceof Error ? error.message : "Gagal memuat ringkasan KPI.";
      setErrorMessage(msg);
      toast.add({
        title: "Gagal memuat dashboard",
        description: msg,
        type: "error",
      });
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }

  function handleRangeChange(nextStartDate: string, nextEndDate: string) {
    setSelectedPeriodId("range");
    setStartDate(nextStartDate);
    setEndDate(nextEndDate);
    const params = new URLSearchParams({
      startDate: nextStartDate,
      endDate: nextEndDate,
    });
    void fetchSummary(params);
  }

  function handlePeriodSelect(value: string, targetYear?: number) {
    setSelectedPeriodId(value);
    if (value === "range") {
      const yr = targetYear ?? selectedYear;
      const yearPeriods = data.availablePeriods
        .filter((p) => p.year === yr)
        .sort((a, b) => a.month - b.month);
      if (yearPeriods.length > 0) {
        const first = yearPeriods[0]!;
        const last = yearPeriods[yearPeriods.length - 1]!;
        const nextStart = `${first.year}-${String(first.month).padStart(2, "0")}-01`;
        const lastDay = new Date(
          Date.UTC(last.year, last.month, 0)
        ).getUTCDate();
        const nextEnd = `${last.year}-${String(last.month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
        handleRangeChange(nextStart, nextEnd);
        return;
      }
      void fetchSummary(new URLSearchParams());
      return;
    }
    const params = new URLSearchParams({ periodId: value });
    void fetchSummary(params);
  }

  function handleRefresh() {
    summaryCacheRef.current.clear();
    if (selectedPeriodId !== "range") {
      void fetchSummary(
        new URLSearchParams({ periodId: selectedPeriodId }),
        true
      );
    } else {
      void fetchSummary(new URLSearchParams({ startDate, endDate }), true);
    }
  }

  useRealtimeSync(
    ["kpi-entries", "kpi-definitions", "units", "unit-groups", "periods"],
    () => {
      handleRefresh();
    }
  );

  const {
    summary,
    period,
    availablePeriods,
    range,
    overallPrevScore,
    levels,
    statusMix,
    watchlist,
    monthlyTrend,
  } = data;

  const activePeriodId = period ? String(period.id) : "";
  const hasOverallData = summary.filledKpis > 0;
  const onTargetPct =
    statusMix.measured > 0
      ? Math.round((statusMix.achieved / statusMix.measured) * 100)
      : 0;

  const allUnits = React.useMemo(
    () =>
      summary.groups.flatMap((g) =>
        g.units.map((u) => ({
          ...u,
          groupName: g.name,
          inTotalScore: g.inTotalScore,
        }))
      ),
    [summary.groups]
  );

  const visibleUnits = React.useMemo(() => {
    const q = deferredUnitSearch.trim().toLowerCase();
    return allUnits.filter((u) => {
      if (
        activeGroupTab !== "all" &&
        String(u.unitGroupId) !== activeGroupTab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.unitName.toLowerCase().includes(q) ||
        u.unitCode.toLowerCase().includes(q) ||
        u.groupName.toLowerCase().includes(q) ||
        u.unitLevel.toLowerCase().includes(q)
      );
    });
  }, [allUnits, activeGroupTab, deferredUnitSearch]);

  const unitTablePagination = usePagination(visibleUnits, 10);

  // Real executive highlights derived strictly from live DB metrics
  const measuredUnits = allUnits
    .filter((u) => u.filledKpis > 0)
    .sort((a, b) => b.weightedScore - a.weightedScore);
  const bestUnit = measuredUnits[0] ?? null;
  const worstUnit =
    measuredUnits.length > 1
      ? measuredUnits[measuredUnits.length - 1]!
      : measuredUnits[0] ?? null;
  const unfilledKpis = Math.max(0, summary.totalKpis - summary.filledKpis);
  const overallDelta =
    overallPrevScore !== null ? summary.totalScore - overallPrevScore : null;

  const highlights: Array<{
    tone: "ok" | "warn" | "bad" | "wc";
    icon: React.ComponentType<{ className?: string }>;
    content: React.ReactNode;
  }> = [];

  if (bestUnit) {
    highlights.push({
      tone: "ok",
      icon: Star,
      content: (
        <>
          <strong className="font-semibold text-foreground">
            {bestUnit.unitName} ({bestUnit.unitLevel})
          </strong>{" "}
          memimpin dengan skor berbobot{" "}
          <span className="font-mono font-semibold">
            {bestUnit.weightedScore.toFixed(1)}%
          </span>
          .
        </>
      ),
    });
  }

  if (worstUnit && worstUnit.weightedScore < 99.9 && worstUnit !== bestUnit) {
    highlights.push({
      tone: "warn",
      icon: TrendingDown,
      content: (
        <>
          <strong className="font-semibold text-foreground">
            {worstUnit.unitName} ({worstUnit.unitLevel})
          </strong>{" "}
          terendah di{" "}
          <span className="font-mono font-semibold">
            {worstUnit.weightedScore.toFixed(1)}%
          </span>{" "}
          sebagai fokus perbaikan utama.
        </>
      ),
    });
  }

  if (watchlist[0]) {
    highlights.push({
      tone: "bad",
      icon: AlertTriangle,
      content: (
        <>
          Risiko teratas:{" "}
          <strong className="font-semibold text-foreground">
            {watchlist[0].metric}
          </strong>{" "}
          ({watchlist[0].code}) dengan aktual{" "}
          <span className="font-mono">{watchlist[0].actualValue || "-"}</span>{" "}
          vs target {watchlist[0].target}.
        </>
      ),
    });
  }

  if (summary.filledKpis > 0) {
    highlights.push({
      tone: summary.checkedRate >= 90 ? "ok" : "wc",
      icon: CheckCircle2,
      content: (
        <>
          Verifikasi admin mencapai{" "}
          <strong className="font-mono font-semibold text-foreground">
            {summary.checkedKpis}/{summary.totalKpis}
          </strong>{" "}
          KPI ({summary.checkedRate.toFixed(1)}%).
        </>
      ),
    });
  }

  if (unfilledKpis > 0) {
    highlights.push({
      tone: "wc",
      icon: Calendar,
      content: (
        <>
          <strong className="font-mono font-semibold text-foreground">
            {unfilledKpis}
          </strong>{" "}
          KPI belum memiliki isian pada periode {range.label} dan perlu
          dilengkapi melalui Input KPI.
        </>
      ),
    });
  }

  const l1Tone = scoreStatus(levels.l1.score, levels.l1.filledKpis > 0);
  const l2Tone = scoreStatus(levels.l2.score, levels.l2.filledKpis > 0);

  const icoClass = (tone: "ok" | "warn" | "bad" | "na" | "wc") => {
    switch (tone) {
      case "ok":
        return "bg-[var(--pulse-ok-bg)] text-[var(--pulse-ok-text)]";
      case "warn":
        return "bg-[var(--pulse-warn-bg)] text-[var(--pulse-warn-text)]";
      case "bad":
        return "bg-[var(--pulse-bad-bg)] text-[var(--pulse-bad-text)]";
      case "wc":
        return "bg-[var(--pulse-wc-bg)] text-[var(--pulse-wc-text)]";
      default:
        return "bg-[var(--pulse-na-bg)] text-[var(--pulse-na-text)]";
    }
  };

  const deptLeftBorder = (tone: "ok" | "warn" | "bad" | "na") => {
    switch (tone) {
      case "ok":
        return "border-l-[var(--pulse-ok)]";
      case "warn":
        return "border-l-[var(--pulse-warn)]";
      case "bad":
        return "border-l-[var(--pulse-bad)]";
      default:
        return "border-l-[var(--pulse-na)]";
    }
  };

  const availableYears = React.useMemo(
    () =>
      Array.from(new Set(availablePeriods.map((p) => p.year))).sort(
        (a, b) => b - a
      ),
    [availablePeriods]
  );

  const activeYear = availableYears.includes(selectedYear)
    ? selectedYear
    : (availableYears[0] ?? selectedYear);

  const yearPeriods = React.useMemo(
    () =>
      availablePeriods
        .filter((p) => p.year === activeYear)
        .sort((a, b) => a.month - b.month),
    [availablePeriods, activeYear]
  );

  const activeMonthObj = React.useMemo(
    () => availablePeriods.find((p) => String(p.id) === selectedPeriodId),
    [availablePeriods, selectedPeriodId]
  );

  function handleYearSelect(yrStr: string | null) {
    if (!yrStr) return;
    const nextYr = Number(yrStr);
    setSelectedYear(nextYr);
    const nextYearPeriods = availablePeriods
      .filter((p) => p.year === nextYr)
      .sort((a, b) => a.month - b.month);
    if (nextYearPeriods.length === 0) return;

    if (selectedPeriodId === "range") {
      const first = nextYearPeriods[0]!;
      const last = nextYearPeriods[nextYearPeriods.length - 1]!;
      const nextStart = `${first.year}-${String(first.month).padStart(2, "0")}-01`;
      const lastDay = new Date(
        Date.UTC(last.year, last.month, 0)
      ).getUTCDate();
      const nextEnd = `${last.year}-${String(last.month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
      handleRangeChange(nextStart, nextEnd);
    } else {
      const cur = availablePeriods.find(
        (p) => String(p.id) === selectedPeriodId
      );
      const matched =
        nextYearPeriods.find((p) => p.month === cur?.month) ??
        nextYearPeriods[0]!;
      handlePeriodSelect(String(matched.id));
    }
  }

  function handleExportCsv() {
    const unitRows = summary.groups.flatMap((group) =>
      group.units.map((unit) => [
        range.label,
        group.name,
        group.inTotalScore ? "Ya" : "Supporting",
        unit.unitCode,
        unit.unitName,
        unit.unitLevel,
        unit.filledKpis > 0 ? unit.weightedScore.toFixed(2) : "-",
        unit.totalWeight.toFixed(2),
        unit.filledKpis,
        unit.totalKpis,
        `${unit.completionRate.toFixed(1)}%`,
        unit.checkedKpis,
        `${unit.checkedRate.toFixed(1)}%`,
      ])
    );

    if (unitRows.length === 0) {
      toast.add({
        title: "Tidak ada data untuk diekspor",
        type: "info",
      });
      return;
    }

    const safeLabel = range.label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    downloadCsvFile(
      `ringkasan-kpi-nsoc-${safeLabel || "periode"}.csv`,
      [
        "Periode",
        "Grup",
        "Masuk Total Skor",
        "Kode Unit",
        "Nama Unit",
        "Level",
        "Indeks Unit (%)",
        "Total Bobot",
        "KPI Terisi",
        "Total KPI",
        "Kelengkapan (%)",
        "KPI Terverifikasi",
        "Verifikasi (%)",
      ],
      unitRows
    );

    toast.add({
      title: "Laporan CSV diunduh",
      description: `${unitRows.length} unit untuk periode ${range.label}.`,
      type: "success",
    });
  }

  return (
    <div className="flex flex-col gap-[18px]">
      {/* Period & Filter Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Periode kinerja:
          </span>
          <span className="rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
            {range.label}
          </span>
          {range.periodCount === 1 && period ? (
            <span
              className={`pulse-chip ${
                period.status === "OPEN"
                  ? "pulse-chip-ok"
                  : period.status === "LOCKED"
                    ? "pulse-chip-warn"
                    : "pulse-chip-na"
              }`}
            >
              {period.status === "OPEN"
                ? "Open"
                : period.status === "LOCKED"
                  ? "Locked"
                  : "Closed"}
            </span>
          ) : (
            <span className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
              {range.periodCount} periode
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availablePeriods.length > 0 && (
            <>
              <Select
                value={String(activeYear)}
                onValueChange={handleYearSelect}
                disabled={isLoading}
              >
                <SelectTrigger
                  aria-label="Pilih tahun dashboard"
                  className="h-10 w-24 rounded-[10px] border-border bg-card font-mono text-xs font-medium hover:border-primary"
                >
                  <SelectValue>{activeYear}</SelectValue>
                </SelectTrigger>
                <SelectContent align="end">
                  {availableYears.map((yr) => (
                    <SelectItem key={yr} value={String(yr)}>
                      {yr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={selectedPeriodId}
                onValueChange={(v) => {
                  if (v) handlePeriodSelect(v, activeYear);
                }}
                disabled={isLoading}
              >
                <SelectTrigger
                  id="dashboard-period-select"
                  aria-label="Pilih bulan atau rentang"
                  className="h-10 min-w-[160px] rounded-[10px] border-border bg-card text-xs font-medium hover:border-primary"
                >
                  <SelectValue>
                    {selectedPeriodId === "range"
                      ? `Setahun (${activeYear})`
                      : activeMonthObj
                        ? (MONTH_NAMES_ID[activeMonthObj.month - 1] ??
                          activeMonthObj.label)
                        : `Setahun (${activeYear})`}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="range">
                    Setahun ({activeYear})
                  </SelectItem>
                  {yearPeriods.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {MONTH_NAMES_ID[p.month - 1] ?? p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}

          <DashboardDateRangeFilter
            startDate={startDate}
            endDate={endDate}
            onRangeChange={handleRangeChange}
            disabled={isLoading}
          />

          {canExport && (
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={isLoading}
              className="h-10 rounded-[10px] border-border bg-card px-3.5 text-xs font-medium hover:border-primary hover:text-[var(--pulse-red-text)]"
            >
              <Download aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            aria-label="Muat ulang data dashboard"
            title="Muat ulang"
            className="grid size-10 place-items-center rounded-[10px] border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${isLoading ? "animate-spin" : ""}`}
            />
          </button>

          {canInputKpi && (
            <Link
              href={
                activePeriodId
                  ? `/kpi/entries?periodId=${encodeURIComponent(activePeriodId)}`
                  : "/kpi/entries"
              }
              className="pulse-btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ClipboardCheck aria-hidden="true" className="size-4" />
              Input KPI
            </Link>
          )}
        </div>
      </div>

      {/* Explicit Error Banner (R-27) */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--pulse-bad)]/40 bg-[var(--pulse-bad-bg)] px-4 py-3 text-sm text-foreground"
        >
          <div className="flex items-center gap-2">
            <AlertCircle
              aria-hidden="true"
              className="size-4 shrink-0 text-[var(--pulse-bad-text)]"
            />
            <span>{errorMessage}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Row 1: 4-Column KPI Stat Grid */}
      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Crimson Gradient Hero Tile */}
        <article className="pulse-hero flex flex-col justify-between gap-2 p-5">
          <div className="relative z-10 flex items-center gap-1.5 text-xs font-medium text-white/90">
            <Activity aria-hidden="true" className="size-4" />
            <span>Indeks KPI NSOC</span>
          </div>
          <div className="relative z-10 font-mono text-[30px] leading-[1.1] font-bold text-white tabular-nums">
            {hasOverallData ? `${summary.totalScore.toFixed(2)}%` : "-"}
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2">
            {hasOverallData && (
              <DeltaPill
                current={summary.totalScore}
                previous={overallPrevScore}
                inverted
              />
            )}
            <span className="text-xs text-white/85">
              Maturitas:{" "}
              <strong className="font-semibold text-white">
                {hasOverallData ? maturityLabel(summary.totalScore) : "-"}
              </strong>
            </span>
          </div>
          <div className="relative z-10 mt-1">
            <ProgressBar
              value={hasOverallData ? summary.totalScore : 0}
              tone="white"
            />
          </div>
        </article>

        {/* Card 2: L1 Index */}
        <article className="pulse-card relative flex flex-col justify-between gap-2 p-5">
          <div
            aria-hidden="true"
            className={`absolute top-4 right-4 grid size-10 place-items-center rounded-[12px] ${icoClass(l1Tone === "na" ? "wc" : l1Tone)}`}
          >
            <Layers className="size-[18px]" />
          </div>
          <div className="pr-12 text-xs font-medium text-muted-foreground">
            Indeks L1
          </div>
          <div className="font-mono text-[30px] leading-[1.1] font-bold text-foreground tabular-nums">
            {levels.l1.filledKpis > 0 ? `${levels.l1.score.toFixed(2)}%` : "-"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {levels.l1.filledKpis > 0 && (
              <DeltaPill
                current={levels.l1.score}
                previous={levels.l1.prevScore}
              />
            )}
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {levels.l1.filledKpis}/{levels.l1.totalKpis} KPI terukur
            </span>
          </div>
          <div className="mt-1">
            <ProgressBar
              value={levels.l1.filledKpis > 0 ? levels.l1.score : 0}
              tone="brand"
            />
          </div>
        </article>

        {/* Card 3: L2 Index */}
        <article className="pulse-card relative flex flex-col justify-between gap-2 p-5">
          <div
            aria-hidden="true"
            className={`absolute top-4 right-4 grid size-10 place-items-center rounded-[12px] ${icoClass(l2Tone === "na" ? "wc" : l2Tone)}`}
          >
            <Layers2 className="size-[18px]" />
          </div>
          <div className="pr-12 text-xs font-medium text-muted-foreground">
            Indeks L2
          </div>
          <div className="font-mono text-[30px] leading-[1.1] font-bold text-foreground tabular-nums">
            {levels.l2.filledKpis > 0 ? `${levels.l2.score.toFixed(2)}%` : "-"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {levels.l2.filledKpis > 0 && (
              <DeltaPill
                current={levels.l2.score}
                previous={levels.l2.prevScore}
              />
            )}
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {levels.l2.filledKpis}/{levels.l2.totalKpis} KPI terukur
            </span>
          </div>
          <div className="mt-1">
            <ProgressBar
              value={levels.l2.filledKpis > 0 ? levels.l2.score : 0}
              tone="brand"
            />
          </div>
        </article>

        {/* Card 4: KPIs On Target */}
        <article className="pulse-card relative flex flex-col justify-between gap-2 p-5">
          <div
            aria-hidden="true"
            className={`absolute top-4 right-4 grid size-10 place-items-center rounded-[12px] ${icoClass("ok")}`}
          >
            <Check className="size-[18px]" />
          </div>
          <div className="pr-12 text-xs font-medium text-muted-foreground">
            KPI Mencapai Target
          </div>
          <div className="font-mono text-[30px] leading-[1.1] font-bold text-foreground tabular-nums">
            {statusMix.measured > 0 ? `${onTargetPct}%` : "-"}
          </div>
          <div className="font-mono text-xs text-muted-foreground tabular-nums">
            {statusMix.achieved} dari {statusMix.measured} KPI terukur
          </div>
          <div className="mt-1">
            <ProgressBar
              value={statusMix.measured > 0 ? onTargetPct : 0}
              tone="ok"
            />
          </div>
        </article>
      </div>

      {/* Row 2: Trend Line + Status Mix Donut */}
      <DashboardCharts
        rangeLabel={range.label}
        monthlyTrend={monthlyTrend}
        statusMix={statusMix}
      />

      {/* Row 3: Executive Narrative + Priority Watchlist */}
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
        {/* Executive Narrative */}
        <section
          aria-label="Narasi Eksekutif"
          className="pulse-card p-5 lg:col-span-7"
        >
          <div className="mb-3.5">
            <h2 className="m-0 text-[15px] font-semibold text-foreground">
              Narasi Eksekutif
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Sorotan utama berdasarkan data aktual database
            </p>
          </div>

          <p className="m-0 text-sm leading-[1.75] text-foreground">
            {hasOverallData ? (
              <>
                Untuk periode{" "}
                <strong className="font-semibold text-[var(--pulse-red-text)]">
                  {range.label}
                </strong>
                , NSOC Service Delivery mencatat indeks KPI berbobot{" "}
                <strong className="font-mono font-semibold text-[var(--pulse-red-text)]">
                  {summary.totalScore.toFixed(2)}%
                </strong>{" "}
                (L1{" "}
                <span className="font-mono">
                  {levels.l1.filledKpis > 0
                    ? `${levels.l1.score.toFixed(2)}%`
                    : "-"}
                </span>{" "}
                &middot; L2{" "}
                <span className="font-mono">
                  {levels.l2.filledKpis > 0
                    ? `${levels.l2.score.toFixed(2)}%`
                    : "-"}
                </span>{" "}
                &middot; Supporting{" "}
                <span className="font-mono">
                  {summary.supportingScore.toFixed(2)}%
                </span>
                )
                {overallDelta !== null && Math.abs(overallDelta) >= 0.05 && (
                  <>
                    , {overallDelta >= 0 ? "naik" : "turun"}{" "}
                    <span className="font-mono font-medium">
                      {Math.abs(overallDelta).toFixed(2)} poin
                    </span>{" "}
                    dibanding periode sebelumnya
                  </>
                )}
                .{" "}
                <strong className="font-mono font-semibold text-[var(--pulse-red-text)]">
                  {statusMix.achieved}
                </strong>{" "}
                dari {statusMix.measured} KPI terukur mencapai target,{" "}
                {statusMix.onProgress} di bawah target, dan{" "}
                {statusMix.notAchieved} tidak tercapai. Level maturitas operasi
                NSOC:{" "}
                <strong className="font-semibold text-[var(--pulse-red-text)]">
                  {maturityLabel(summary.totalScore)}
                </strong>
                .
              </>
            ) : (
              <>
                Belum terdapat realisasi KPI pada periode{" "}
                <strong className="font-semibold text-[var(--pulse-red-text)]">
                  {range.label}
                </strong>
                .{" "}
                {canInputKpi ? (
                  <>
                    Mulai pengisian realisasi di menu{" "}
                    <Link
                      href="/kpi/entries"
                      className="font-semibold text-[var(--pulse-red-text)] underline-offset-4 hover:underline"
                    >
                      Input KPI
                    </Link>{" "}
                    untuk menampilkan indeks berbobot dan analisa kinerja otomatis.
                  </>
                ) : (
                  "Indeks berbobot dan analisa kinerja akan tampil otomatis setelah realisasi KPI unit diinput."
                )}
              </>
            )}
          </p>

          {highlights.length > 0 && (
            <div className="mt-4 divide-y divide-dashed divide-border">
              {highlights.map((hl, idx) => (
                <div key={idx} className="flex items-start gap-3 py-3 first:pt-2 last:pb-0">
                  <div
                    aria-hidden="true"
                    className={`grid size-[34px] shrink-0 place-items-center rounded-[10px] ${icoClass(hl.tone)}`}
                  >
                    <hl.icon className="size-4" />
                  </div>
                  <p className="m-0 pt-1 text-[13.5px] leading-relaxed text-foreground">
                    {hl.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Priority Watchlist */}
        <section
          aria-label="Daftar Pantauan Prioritas"
          className="pulse-card flex flex-col p-5 lg:col-span-5"
        >
          <div className="mb-3.5 flex items-start justify-between gap-2">
            <div>
              <h2 className="m-0 text-[15px] font-semibold text-foreground">
                Daftar Pantauan Prioritas
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                KPI yang perlu perhatian dan tindak lanjut
              </p>
            </div>
            {canInputKpi && (
              <Link
                href={
                  activePeriodId
                    ? `/kpi/entries?periodId=${encodeURIComponent(activePeriodId)}`
                    : "/kpi/entries"
                }
                className="inline-flex h-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)]"
              >
                Lihat semua
              </Link>
            )}
          </div>

          {watchlist.length > 0 ? (
            <div className="divide-y divide-dashed divide-border">
              {watchlist.slice(0, 7).map((item) => {
                const isCritical = item.achievementStatus === "NOT_ACHIEVED";
                return (
                  <button
                    key={item.entryId}
                    type="button"
                    onClick={() => setSelectedWatchItem(item)}
                    className="flex w-full items-center gap-3 rounded-lg py-3 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div
                      aria-hidden="true"
                      className={`grid size-[34px] shrink-0 place-items-center rounded-[10px] ${icoClass(isCritical ? "bad" : "warn")}`}
                    >
                      <AlertTriangle className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-foreground">
                        {item.metric}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {item.code} &middot; {item.unitName} &middot;{" "}
                        {item.actualValue || "-"} vs {item.target}
                      </div>
                    </div>
                    <span
                      className={`pulse-chip shrink-0 ${
                        isCritical ? "pulse-chip-bad" : "pulse-chip-warn"
                      }`}
                    >
                      {isCritical ? "Kritis" : "Waspada"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
              <div
                aria-hidden="true"
                className={`grid size-12 place-items-center rounded-2xl ${icoClass(hasOverallData ? "ok" : "na")}`}
              >
                <CheckCircle2 className="size-6" />
              </div>
              <p className="m-0 max-w-xs text-sm text-muted-foreground">
                {hasOverallData
                  ? "Seluruh KPI terukur mencapai target pada periode ini."
                  : "Belum ada data KPI pada periode ini. Silakan input realisasi terlebih dahulu."}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Department / Unit Performance Tiles */}
      <section
        aria-label="Kinerja Departemen dan Unit"
        className="pulse-card p-5"
      >
        <div className="mb-3.5">
          <h2 className="m-0 text-[15px] font-semibold text-foreground">
            Kinerja Departemen &amp; Unit
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Indeks berbobot per unit kerja. Klik unit untuk memfilter tabel di
            bawah.
          </p>
        </div>

        {allUnits.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {hasAllUnitsAccess
              ? "Belum ada unit kerja aktif. Tambahkan unit melalui menu Unit & Grup."
              : "Akun kamu belum memiliki unit kerja yang ditetapkan. Hubungi Admin."}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {allUnits.map((unit) => {
              const st = scoreStatus(unit.weightedScore, unit.filledKpis > 0);
              const isSelected = activeGroupTab === String(unit.unitGroupId);
              return (
                <button
                  key={unit.unitId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    setActiveGroupTab(
                      isSelected ? "all" : String(unit.unitGroupId)
                    )
                  }
                  className={`rounded-[14px] border border-l-4 bg-[var(--pulse-surface-2)] p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${deptLeftBorder(st)} ${
                    isSelected
                      ? "border-primary ring-1 ring-primary/30"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate text-[13px] font-bold text-foreground">
                      {unit.unitName}
                    </b>
                    <span className="shrink-0 rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                      {unit.unitLevel}
                    </span>
                  </div>
                  <div className="my-1.5 font-mono text-2xl font-bold text-foreground tabular-nums">
                    {unit.filledKpis > 0
                      ? `${unit.weightedScore.toFixed(1)}%`
                      : "-"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {unit.filledKpis} terukur &middot; {unit.totalKpis} KPI
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Row 5: Unit Performance Table with Search + Filter Dropdown */}
      <section
        aria-label="Rincian Performa per Unit"
        className="pulse-card p-5"
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="m-0 text-[15px] font-semibold text-foreground">
              Rincian Performa per Unit
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Menampilkan {visibleUnits.length} dari {summary.totalUnits} unit
              kerja
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <label htmlFor="dashboard-unit-search" className="sr-only">
                Cari unit kerja
              </label>
              <input
                id="dashboard-unit-search"
                type="search"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="Cari unit atau grup..."
                className="h-9 w-full rounded-[10px] border border-border bg-card pr-3 pl-9 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:shadow-[0_0_0_3px_rgba(228,0,43,0.12)]"
              />
            </div>

            <Select
              value={activeGroupTab}
              onValueChange={(value) => setActiveGroupTab(value ?? "all")}
            >
              <SelectTrigger
                aria-label="Filter grup unit"
                className="h-9 w-full rounded-[10px] bg-card text-xs sm:w-56"
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <Filter
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  <SelectValue>
                    {activeGroupTab === "all"
                      ? `Semua Grup (${summary.totalUnits})`
                      : (() => {
                          const found = summary.groups.find(
                            (g) => String(g.unitGroupId) === activeGroupTab
                          );
                          return found
                            ? `${found.name} (${found.unitCount})`
                            : `Semua Grup (${summary.totalUnits})`;
                        })()}
                  </SelectValue>
                </span>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">
                  Semua Grup ({summary.totalUnits})
                </SelectItem>
                {summary.groups.map((group) => (
                  <SelectItem
                    key={group.unitGroupId}
                    value={String(group.unitGroupId)}
                  >
                    {group.name} ({group.unitCount})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {visibleUnits.length === 0 ? (
          <div className="rounded-[12px] border border-border px-6 py-12 text-center text-sm text-muted-foreground">
            {unitSearch.trim()
              ? `Tidak ada unit yang cocok dengan "${unitSearch.trim()}".`
              : hasAllUnitsAccess
                ? "Belum ada unit kerja aktif pada grup terpilih."
                : "Akun kamu belum memiliki unit kerja yang ditetapkan. Hubungi Admin."}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[12px] border border-border">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border bg-[var(--pulse-surface-2)] text-left text-[11.5px] font-semibold tracking-[0.5px] text-muted-foreground uppercase">
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Unit</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Grup</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Level</th>
                  <th className="w-44 px-3.5 py-2.5 whitespace-nowrap">
                    Pengisian
                  </th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    Verifikasi
                  </th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    Bobot
                  </th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                    Skor
                  </th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                  {canInputKpi && (
                    <th className="w-16 px-3.5 py-2.5 text-right whitespace-nowrap">
                      <span className="sr-only">Aksi</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {unitTablePagination.items.map((unit) => {
                  const detailHref = activePeriodId
                    ? `/kpi/entries?unitId=${unit.unitId}&periodId=${encodeURIComponent(activePeriodId)}`
                    : `/kpi/entries?unitId=${unit.unitId}`;
                  const st = scoreStatus(
                    unit.weightedScore,
                    unit.filledKpis > 0
                  );
                  const chipMeta =
                    st === "ok"
                      ? { label: "Tercapai", cls: "pulse-chip-ok" }
                      : st === "warn"
                        ? { label: "Di bawah target", cls: "pulse-chip-warn" }
                        : st === "bad"
                          ? { label: "Tidak tercapai", cls: "pulse-chip-bad" }
                          : { label: "Tanpa data", cls: "pulse-chip-na" };

                  return (
                    <tr
                      key={unit.unitId}
                      className="border-b border-border transition-colors last:border-b-0 hover:bg-[var(--pulse-surface-2)]"
                    >
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-foreground">
                          {unit.unitName}
                        </div>
                        <div className="font-mono text-[11.5px] text-muted-foreground">
                          {unit.unitCode}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="text-[13px] text-foreground">
                          {unit.groupName}
                        </div>
                        {!unit.inTotalScore && (
                          <div className="text-[11px] text-muted-foreground">
                            Supporting
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="rounded-md border border-border bg-[var(--pulse-surface-2)] px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {unit.unitLevel}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <ProgressBar
                              value={unit.completionRate}
                              tone={st === "na" ? "na" : st}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-xs text-muted-foreground tabular-nums">
                            {unit.filledKpis}/{unit.totalKpis}
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-xs text-foreground tabular-nums">
                        {unit.checkedKpis}/{unit.totalKpis}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {unit.totalWeight}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-foreground tabular-nums">
                        {unit.filledKpis > 0
                          ? `${unit.weightedScore.toFixed(2)}%`
                          : "-"}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className={`pulse-chip ${chipMeta.cls}`}>
                          {chipMeta.label}
                        </span>
                      </td>
                      {canInputKpi && (
                        <td className="px-3.5 py-2.5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Aksi unit ${unit.unitName}`}
                                />
                              }
                            >
                              <MoreHorizontal
                                aria-hidden="true"
                                className="size-4"
                              />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem
                                render={<Link href={detailHref} />}
                              >
                                <ClipboardCheck aria-hidden="true" />
                                Buka Input KPI
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <TablePagination
              page={unitTablePagination.page}
              pageSize={unitTablePagination.pageSize}
              total={unitTablePagination.total}
              totalPages={unitTablePagination.totalPages}
              itemLabel="unit"
              onPageChange={unitTablePagination.setPage}
              onPageSizeChange={unitTablePagination.setPageSize}
            />
          </div>
        )}
      </section>

      {/* Slide-over KPI Detail Drawer */}
      {selectedWatchItem && (
        <KpiDetailDrawer
          item={selectedWatchItem}
          canInputKpi={canInputKpi}
          onClose={() => setSelectedWatchItem(null)}
        />
      )}

      {/* Full-Screen NOC Wallboard Mode */}
      {isWallboardOpen && (
        <WallboardOverlay
          open={isWallboardOpen}
          onClose={handleCloseWallboard}
          data={data}
        />
      )}
    </div>
  );
}
