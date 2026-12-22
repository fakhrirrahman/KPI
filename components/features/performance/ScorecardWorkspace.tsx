"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Layers,
  Printer,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  PerformanceDataset,
  PerformanceKpiRow,
  ScorecardStatus,
} from "@/app/api/performance/service/performance.types";
import { Button } from "@/components/ui/button";

const PerformanceKpiDrawer = dynamic(
  () =>
    import("@/components/features/performance/PerformanceKpiDrawer").then(
      (mod) => mod.PerformanceKpiDrawer
    ),
  { ssr: false }
);
import { Input } from "@/components/ui/input";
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
import { toast } from "@/components/ui/toast";
import { resolveUnitScorecardLevel } from "@/lib/auth/permissions";
import { usePagination } from "@/hooks/use-pagination";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";

interface ScorecardWorkspaceProps {
  level: "L1" | "L2";
  dataset: PerformanceDataset;
  canExport?: boolean;
  canManageKpi?: boolean;
  canInputKpi?: boolean;
}

const STATUS_LABELS: Record<ScorecardStatus, string> = {
  ok: "Tercapai",
  warn: "Di Bawah Target",
  bad: "Tidak Tercapai",
  na: "Tanpa Data",
};

function statusStyles(status: ScorecardStatus) {
  switch (status) {
    case "ok":
      return {
        chip: "pulse-chip-ok",
        bar: "var(--pulse-ok)",
        stroke: "#12A150",
      };
    case "warn":
      return {
        chip: "pulse-chip-warn",
        bar: "var(--pulse-warn)",
        stroke: "#D97706",
      };
    case "bad":
      return {
        chip: "pulse-chip-bad",
        bar: "var(--pulse-bad)",
        stroke: "#E4002B",
      };
    default:
      return {
        chip: "pulse-chip-na",
        bar: "var(--pulse-na)",
        stroke: "#94A3B8",
      };
  }
}

function computeRowState(
  kpi: PerformanceKpiRow,
  periodKey: string,
  allPeriodKeys: string[]
): {
  actualDisplay: string;
  achievementPct: number | null;
  status: ScorecardStatus;
} {
  if (periodKey !== "YTD") {
    const pt = kpi.monthly[periodKey];
    if (!pt) {
      return { actualDisplay: "-", achievementPct: null, status: "na" };
    }
    return {
      actualDisplay: pt.actualDisplay,
      achievementPct: pt.achievementPct,
      status: pt.status,
    };
  }

  const pts = allPeriodKeys
    .map((k) => kpi.monthly[k])
    .filter((pt) => pt && pt.achievementPct !== null);
  if (pts.length === 0) {
    return { actualDisplay: "-", achievementPct: null, status: "na" };
  }
  const avgAch =
    Math.round(
      (pts.reduce((sum, pt) => sum + (pt!.achievementPct ?? 0), 0) /
        pts.length) *
        10
    ) / 10;
  const status: ScorecardStatus =
    avgAch >= 99.5 ? "ok" : avgAch >= 50 ? "warn" : "bad";
  return {
    actualDisplay: `${avgAch.toFixed(1)}% (YTD)`,
    achievementPct: avgAch,
    status,
  };
}

function computeLevelIndex(
  kpis: PerformanceKpiRow[],
  periodKey: string,
  allPeriodKeys: string[]
): number | null {
  let weightedEarned = 0;
  let totalWeight = 0;
  for (const kpi of kpis) {
    const st = computeRowState(kpi, periodKey, allPeriodKeys);
    if (st.achievementPct === null) continue;
    const w = kpi.weight > 0 ? kpi.weight : 1;
    weightedEarned += (st.achievementPct / 100) * w;
    totalWeight += w;
  }
  if (totalWeight === 0) return null;
  return Math.round((weightedEarned / totalWeight) * 10000) / 100;
}

function Sparkline({
  values,
  color,
}: {
  values: Array<number | null>;
  color: string;
}) {
  const valid = values
    .map((v, idx) => ({ v, idx }))
    .filter((item): item is { v: number; idx: number } => item.v !== null);

  if (valid.length < 2) {
    return (
      <svg
        width="88"
        height="26"
        viewBox="0 0 88 26"
        aria-hidden="true"
        className="overflow-visible"
      >
        <line
          x1="4"
          y1="13"
          x2="84"
          y2="13"
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      </svg>
    );
  }

  const min = Math.min(...valid.map((x) => x.v));
  const max = Math.max(...valid.map((x) => x.v));
  const span = max - min || 1;
  const step = 80 / Math.max(1, values.length - 1);

  const points = valid
    .map((pt) => {
      const x = 4 + pt.idx * step;
      const y = 22 - ((pt.v - min) / span) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const last = valid[valid.length - 1]!;
  const lastX = 4 + last.idx * step;
  const lastY = 22 - ((last.v - min) / span) * 18;

  return (
    <svg
      width="88"
      height="26"
      viewBox="0 0 88 26"
      aria-hidden="true"
      className="overflow-visible"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={lastX} cy={lastY} r="2.6" fill={color} />
    </svg>
  );
}

export function ScorecardWorkspace({
  level,
  dataset,
  canExport = false,
  canManageKpi = false,
  canInputKpi = false,
}: ScorecardWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isYearPending, startYearTransition] = React.useTransition();

  useRealtimeSync(
    ["kpi-entries", "kpi-definitions", "units", "periods"],
    () => {
      router.refresh();
    }
  );

  const levelKpis = React.useMemo(
    () =>
      dataset.kpis.filter((k) =>
        dataset.canViewAllUnits
          ? k.level === level
          : resolveUnitScorecardLevel({ level: k.level, code: k.unitCode }) ===
            level
      ),
    [dataset.canViewAllUnits, dataset.kpis, level]
  );

  const periodKeys = React.useMemo(
    () => dataset.periods.map((p) => p.key),
    [dataset.periods]
  );

  const [selectedPeriodKey, setSelectedPeriodKey] = React.useState<string>(
    dataset.latestPeriodKey
  );
  const [search, setSearch] = React.useState("");
  const deferredSearch = React.useDeferredValue(search);
  const [deptFilter, setDeptFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [activeKpi, setActiveKpi] = React.useState<PerformanceKpiRow | null>(
    null
  );

  const levelUnits = React.useMemo(
    () =>
      dataset.units.filter((u) =>
        dataset.canViewAllUnits
          ? u.level === level
          : resolveUnitScorecardLevel({ level: u.level, code: u.code }) ===
            level
      ),
    [dataset.canViewAllUnits, dataset.units, level]
  );

  const departments = React.useMemo(
    () =>
      Array.from(
        new Set([
          ...levelUnits.map((u) => u.name),
          ...levelKpis.map((k) => k.dept),
        ])
      ),
    [levelUnits, levelKpis]
  );

  const currentIdx = React.useMemo(
    () => computeLevelIndex(levelKpis, selectedPeriodKey, periodKeys),
    [levelKpis, selectedPeriodKey, periodKeys]
  );

  const prevPeriodKey = React.useMemo(() => {
    if (selectedPeriodKey === "YTD") return null;
    const i = periodKeys.indexOf(selectedPeriodKey);
    return i > 0 ? periodKeys[i - 1]! : null;
  }, [selectedPeriodKey, periodKeys]);

  const prevIdx = React.useMemo(
    () =>
      prevPeriodKey
        ? computeLevelIndex(levelKpis, prevPeriodKey, periodKeys)
        : null,
    [levelKpis, prevPeriodKey, periodKeys]
  );

  const deltaPts =
    currentIdx !== null && prevIdx !== null
      ? Math.round((currentIdx - prevIdx) * 100) / 100
      : null;

  const summaryCounts = React.useMemo(() => {
    const counts = { ok: 0, warn: 0, bad: 0, na: 0 };
    for (const kpi of levelKpis) {
      const st = computeRowState(kpi, selectedPeriodKey, periodKeys);
      counts[st.status]++;
    }
    return { ...counts, measured: levelKpis.length - counts.na };
  }, [levelKpis, selectedPeriodKey, periodKeys]);

  const filteredRows = React.useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return levelKpis
      .map((kpi) => {
        const state = computeRowState(kpi, selectedPeriodKey, periodKeys);
        return { kpi, state };
      })
      .filter(({ kpi, state }) => {
        if (deptFilter !== "all" && kpi.dept !== deptFilter) return false;
        if (statusFilter !== "all" && state.status !== statusFilter) {
          return false;
        }
        if (q) {
          const hit =
            kpi.id.toLowerCase().includes(q) ||
            kpi.metric.toLowerCase().includes(q) ||
            kpi.scope.toLowerCase().includes(q) ||
            kpi.dept.toLowerCase().includes(q) ||
            kpi.service.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
  }, [
    levelKpis,
    selectedPeriodKey,
    periodKeys,
    deptFilter,
    statusFilter,
    deferredSearch,
  ]);

  const rowPagination = usePagination(filteredRows, 10);

  const groupedRows = React.useMemo(() => {
    const map = new Map<
      string,
      { dept: string; service: string; items: typeof filteredRows }
    >();
    for (const row of rowPagination.items) {
      const key = `${row.kpi.dept}|${row.kpi.service}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(row);
      } else {
        map.set(key, {
          dept: row.kpi.dept,
          service: row.kpi.service,
          items: [row],
        });
      }
    }
    return Array.from(map.values());
  }, [rowPagination.items]);

  const selectedPeriodLabel = React.useMemo(() => {
    if (selectedPeriodKey === "YTD") return `YTD ${dataset.year}`;
    return (
      dataset.periods.find((p) => p.key === selectedPeriodKey)?.label ??
      selectedPeriodKey
    );
  }, [dataset.periods, dataset.year, selectedPeriodKey]);

  function handleExportCsv() {
    const header = [
      "ID",
      "Level",
      "Departemen",
      "Service",
      "Scope",
      "KPI",
      "Bobot",
      "Target",
      "Aktual",
      "Pencapaian (%)",
      "Status",
    ];
    const lines = filteredRows.map(({ kpi, state }) =>
      [
        kpi.id,
        kpi.level,
        kpi.dept,
        kpi.service,
        kpi.scope,
        kpi.metric,
        kpi.weight,
        kpi.target,
        state.actualDisplay,
        state.achievementPct ?? "",
        STATUS_LABELS[state.status],
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",")
    );

    const csv = [header.join(","), ...lines].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `NSOC_PULSE_Scorecard_${level}_${selectedPeriodKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast.add({
      title: `Scorecard ${level} diekspor`,
      description: `${filteredRows.length} baris KPI bulanan berhasil diunduh.`,
      type: "success",
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {dataset.schemaWarning && (
        <div className="pulse-chip-warn flex items-start gap-2.5 rounded-[12px] border border-amber-500/30 px-4 py-3 text-xs font-medium">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{dataset.schemaWarning}</span>
        </div>
      )}

      {/* Top strip: Monthly-only period selector */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground">
            <Calendar
              aria-hidden="true"
              className="size-3.5 text-[var(--pulse-red-text)]"
            />
            Periode Bulanan: {selectedPeriodLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            Cakupan:{" "}
            <strong className="text-foreground">
              {dataset.canViewAllUnits
                ? `Semua Unit ${level} (${levelUnits.length})`
                : levelUnits.length > 0
                  ? levelUnits.map((u) => u.name).join(", ")
                  : "Unit Saya"}
            </strong>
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
                aria-label="Pilih tahun pelaporan"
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

          <Select
            value={selectedPeriodKey}
            onValueChange={(v) => {
              if (v) setSelectedPeriodKey(v);
            }}
          >
            <SelectTrigger
              aria-label="Pilih bulan pelaporan"
              className="h-10 w-48 rounded-[10px] bg-card"
            >
              <SelectValue>{selectedPeriodLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {[...dataset.periods].reverse().map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
              <SelectItem value="YTD">YTD {dataset.year}</SelectItem>
            </SelectContent>
          </Select>

          {canExport && (
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              className="h-10 rounded-[10px] px-3.5 whitespace-nowrap"
            >
              <Download aria-hidden="true" className="size-4" />
              <span>Export CSV</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="h-10 rounded-[10px] px-3.5 whitespace-nowrap"
          >
            <Printer aria-hidden="true" className="size-4" />
            <span>Cetak</span>
          </Button>
        </div>
      </div>

      {/* 4 Summary Tiles matching NSOC PULSE mockup */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="pulse-hero flex flex-col justify-between gap-2 rounded-[14px] p-5 text-white shadow-sm">
          <p className="text-xs font-semibold tracking-wide text-white/85 uppercase">
            Indeks {level} (Bulanan)
          </p>
          <p className="font-mono text-3xl font-bold tabular-nums">
            {currentIdx !== null ? `${currentIdx.toFixed(2)}%` : "-"}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {deltaPts !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-mono font-semibold text-white">
                {deltaPts >= 0 ? (
                  <TrendingUp aria-hidden="true" className="size-3.5" />
                ) : (
                  <TrendingDown aria-hidden="true" className="size-3.5" />
                )}
                {deltaPts >= 0 ? "+" : ""}
                {deltaPts.toFixed(2)} pts
              </span>
            ) : (
              <span className="text-white/80">Agregasi YTD {dataset.year}</span>
            )}
          </div>
        </div>

        <div className="pulse-card flex flex-col justify-between gap-2 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Tercapai
            </span>
            <span className="pulse-chip-good grid size-8 place-items-center rounded-lg">
              <CheckCircle2 aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
            {summaryCounts.ok}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              / {summaryCounts.measured}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            {summaryCounts.na} tanpa data pada periode ini
          </p>
        </div>

        <div className="pulse-card flex flex-col justify-between gap-2 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Di Bawah Target
            </span>
            <span className="pulse-chip-warn grid size-8 place-items-center rounded-lg">
              <AlertTriangle aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
            {summaryCounts.warn}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              / {summaryCounts.measured}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            Perlu pemantauan intensif
          </p>
        </div>

        <div className="pulse-card flex flex-col justify-between gap-2 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Tidak Tercapai
            </span>
            <span className="pulse-chip-bad grid size-8 place-items-center rounded-lg">
              <AlertTriangle aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-foreground">
            {summaryCounts.bad}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              / {summaryCounts.measured}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            Prioritas tindakan perbaikan
          </p>
        </div>
      </div>

      {/* Scorecard Filter & Grouped Table Card */}
      <div className="pulse-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID, nama KPI, scope, atau departemen..."
              aria-label={`Cari KPI Scorecard ${level}`}
              className="h-10 pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              value={deptFilter}
              onValueChange={(v) => setDeptFilter(v ?? "all")}
            >
              <SelectTrigger
                aria-label="Filter departemen"
                className="h-10 w-48"
              >
                <SelectValue>
                  {deptFilter === "all"
                    ? "Departemen: Semua"
                    : `Departemen: ${deptFilter}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Departemen: Semua</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v ?? "all")}
            >
              <SelectTrigger aria-label="Filter status" className="h-10 w-48">
                <SelectValue>
                  {statusFilter === "all"
                    ? "Status: Semua"
                    : `Status: ${STATUS_LABELS[statusFilter as ScorecardStatus]}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Status: Semua</SelectItem>
                <SelectItem value="ok">Tercapai</SelectItem>
                <SelectItem value="warn">Di Bawah Target</SelectItem>
                <SelectItem value="bad">Tidak Tercapai</SelectItem>
                <SelectItem value="na">Tanpa Data</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  ID
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  KPI
                </TableHead>
                <TableHead className="px-3 py-3.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Bobot
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Target
                </TableHead>
                <TableHead className="px-4 py-3.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Aktual
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Pencapaian
                </TableHead>
                <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Status
                </TableHead>
                <TableHead className="px-4 py-3.5 pr-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Tren
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groupedRows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="px-6 py-12 text-center whitespace-normal"
                  >
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                      <Layers
                        aria-hidden="true"
                        className="size-8 text-muted-foreground"
                      />
                      <p className="text-sm font-semibold text-foreground">
                        {levelKpis.length === 0
                          ? `Belum ada Master KPI untuk unit ${level}`
                          : "Tidak ada KPI yang sesuai dengan filter"}
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {levelKpis.length === 0
                          ? levelUnits.length > 0
                            ? `Unit ${level} terdaftar di sistem: ${levelUnits.map((u) => u.name).join(", ")}. Tambahkan KPI pada menu Master KPI lalu isi realisasi bulanan di Input KPI.`
                            : `Tambahkan unit berlevel ${level} di menu Unit & Grup, lalu buat Master KPI.`
                          : "Ubah kata kunci pencarian, departemen, atau filter status."}
                      </p>
                      {levelKpis.length === 0 && (canManageKpi || canInputKpi) && (
                        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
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
                  </TableCell>
                </TableRow>
              ) : (
                groupedRows.map((group) => (
                  <React.Fragment key={`${group.dept}-${group.service}`}>
                    <TableRow className="bg-muted/45 hover:bg-muted/45">
                      <TableCell
                        colSpan={8}
                        className="px-5 py-2.5 text-xs font-bold text-foreground"
                      >
                        <span>{group.dept}</span>
                        <span className="mx-1.5 text-muted-foreground">·</span>
                        <span className="font-medium text-muted-foreground">
                          {group.service}
                        </span>
                      </TableCell>
                    </TableRow>
                    {group.items.map(({ kpi, state }) => {
                      const styles = statusStyles(state.status);
                      const sparkSeries = periodKeys.map((pk) => {
                        const pt = kpi.monthly[pk];
                        if (!pt || pt.achievementPct === null) return null;
                        return pt.numericValue !== null
                          ? pt.numericValue
                          : pt.achievementPct;
                      });

                      return (
                        <TableRow
                          key={kpi.id}
                          onClick={() => setActiveKpi(kpi)}
                          className="cursor-pointer transition-colors hover:bg-muted/35"
                        >
                          <TableCell className="px-4 py-4 pl-5 align-middle font-mono text-xs font-semibold whitespace-nowrap text-muted-foreground">
                            {kpi.id}
                          </TableCell>

                          <TableCell className="min-w-[230px] max-w-[320px] px-4 py-4 align-middle whitespace-normal">
                            <p className="text-[13px] leading-snug font-semibold text-foreground">
                              {kpi.metric}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {kpi.scope}
                            </p>
                          </TableCell>

                          <TableCell className="px-3 py-4 text-right align-middle font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-foreground">
                            {kpi.weight}
                          </TableCell>

                          <TableCell className="px-4 py-4 align-middle font-mono text-xs whitespace-nowrap text-foreground">
                            {kpi.target}
                          </TableCell>

                          <TableCell className="px-4 py-4 text-right align-middle font-mono text-xs font-bold tabular-nums whitespace-nowrap text-foreground">
                            {state.actualDisplay}
                          </TableCell>

                          <TableCell className="min-w-[140px] px-4 py-4 align-middle whitespace-nowrap">
                            {state.achievementPct === null ? (
                              <span className="font-mono text-xs text-muted-foreground">
                                -
                              </span>
                            ) : (
                              <div className="flex items-center gap-2.5">
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                      width: `${Math.min(100, Math.max(0, state.achievementPct))}%`,
                                      backgroundColor: styles.bar,
                                    }}
                                  />
                                </div>
                                <span className="w-10 text-right font-mono text-xs font-semibold tabular-nums text-foreground">
                                  {Math.round(state.achievementPct)}%
                                </span>
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="px-4 py-4 align-middle whitespace-nowrap">
                            <span
                              className={`${styles.chip} inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: styles.bar }}
                              />
                              {STATUS_LABELS[state.status]}
                            </span>
                          </TableCell>

                          <TableCell className="px-4 py-4 pr-5 align-middle whitespace-nowrap">
                            <Sparkline
                              values={sparkSeries}
                              color={styles.stroke}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </React.Fragment>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {filteredRows.length > 0 && (
          <TablePagination
            page={rowPagination.page}
            pageSize={rowPagination.pageSize}
            total={rowPagination.total}
            totalPages={rowPagination.totalPages}
            itemLabel="KPI"
            onPageChange={rowPagination.setPage}
            onPageSizeChange={rowPagination.setPageSize}
          />
        )}
      </div>

      {activeKpi && (
        <PerformanceKpiDrawer
          kpi={activeKpi}
          periods={dataset.periods}
          selectedPeriodKey={selectedPeriodKey}
          onClose={() => setActiveKpi(null)}
        />
      )}
    </div>
  );
}
