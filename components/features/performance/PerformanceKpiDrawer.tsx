"use client";

import * as React from "react";
import {
  Activity,
  Lightbulb,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  MonthlyPeriodItem,
  PerformanceKpiRow,
  ScorecardStatus,
} from "@/app/api/performance/service/performance.types";

interface PerformanceKpiDrawerProps {
  kpi: PerformanceKpiRow | null;
  periods: MonthlyPeriodItem[];
  selectedPeriodKey: string; // YYYY-MM or "YTD"
  onClose: () => void;
}

function statusMeta(status: ScorecardStatus) {
  switch (status) {
    case "ok":
      return {
        label: "Tercapai",
        chipClass: "pulse-chip-good",
        dotColor: "var(--pulse-good)",
        hex: "#12A150",
      };
    case "warn":
      return {
        label: "Di Bawah Target",
        chipClass: "pulse-chip-warn",
        dotColor: "var(--pulse-warn)",
        hex: "#D97706",
      };
    case "bad":
      return {
        label: "Tidak Tercapai",
        chipClass: "pulse-chip-bad",
        dotColor: "var(--pulse-red)",
        hex: "#E4002B",
      };
    default:
      return {
        label: "Tanpa Data",
        chipClass: "pulse-chip-neutral",
        dotColor: "var(--muted-foreground)",
        hex: "#94A3B8",
      };
  }
}

export function PerformanceKpiDrawer({
  kpi,
  periods,
  selectedPeriodKey,
  onClose,
}: PerformanceKpiDrawerProps) {
  React.useEffect(() => {
    if (!kpi) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [kpi, onClose]);

  if (!kpi) return null;

  const series = periods.map((p) => {
    const pt = kpi.monthly[p.key];
    return {
      periodKey: p.key,
      shortLabel: p.shortLabel,
      label: p.label,
      numericValue: pt?.numericValue ?? null,
      achievementPct: pt?.achievementPct ?? null,
      actualDisplay: pt?.actualDisplay ?? "-",
      status: pt?.status ?? ("na" as ScorecardStatus),
    };
  });

  const measured = series.filter((s) => s.achievementPct !== null);
  const hitCount = measured.filter((s) => s.status === "ok").length;
  const hitRate =
    measured.length > 0 ? Math.round((hitCount / measured.length) * 100) : null;

  const isYtd = selectedPeriodKey === "YTD";
  const currentPoint = isYtd
    ? null
    : (kpi.monthly[selectedPeriodKey] ?? null);

  const ytdAvgAchievement =
    measured.length > 0
      ? Math.round(
          measured.reduce((acc, s) => acc + (s.achievementPct ?? 0), 0) /
            measured.length
        )
      : null;

  const activeAchievement = isYtd
    ? ytdAvgAchievement
    : (currentPoint?.achievementPct ?? null);
  const activeStatus: ScorecardStatus = isYtd
    ? activeAchievement === null
      ? "na"
      : activeAchievement >= 99.5
        ? "ok"
        : activeAchievement >= 50
          ? "warn"
          : "bad"
    : (currentPoint?.status ?? "na");
  const activeMeta = statusMeta(activeStatus);

  const activePeriodLabel = isYtd
    ? `YTD ${periods[0]?.year ?? 2026}`
    : (currentPoint?.label ?? selectedPeriodKey);

  const activeActualDisplay = isYtd
    ? activeAchievement !== null
      ? `${activeAchievement}% (Rata-rata)`
      : "-"
    : (currentPoint?.actualDisplay ?? "-");

  const numericSeries = series.filter((s) => s.numericValue !== null);
  const isNumericChart = kpi.unitType !== "comp" && numericSeries.length > 0;

  // Simple linear forecast from last 3 measured numeric points
  const forecastDisplay = (() => {
    if (!isNumericChart || numericSeries.length < 2) return "-";
    const tail = numericSeries.slice(-3);
    const first = tail[0]!.numericValue!;
    const last = tail[tail.length - 1]!.numericValue!;
    const slope = (last - first) / (tail.length - 1);
    const next = Math.max(0, last + slope * 0.5);
    if (kpi.unitType === "pct") return `${Math.min(100, next).toFixed(2)}%`;
    if (kpi.unitType === "min") return `${next.toFixed(2)} mnt`;
    if (kpi.unitType === "hr") return `${next.toFixed(2)} jam`;
    return `${Math.round(next)} item`;
  })();

  const analysisText =
    activeStatus === "ok"
      ? `Pada periode ${activePeriodLabel}, KPI ${kpi.id} mencapai target dengan realisasi ${activeActualDisplay} (target ${kpi.target}). Tingkat konsistensi tahunan (hit rate) berada di ${hitRate ?? 0}% dari ${measured.length} bulan terukur.`
      : activeStatus === "warn"
        ? `Pada periode ${activePeriodLabel}, KPI ${kpi.id} berada di bawah target dengan realisasi ${activeActualDisplay} dibanding target ${kpi.target}. Perlu evaluasi operasional pada unit ${kpi.dept} agar kembali ke zona tercapai bulan berikutnya.`
        : activeStatus === "bad"
          ? `Pada periode ${activePeriodLabel}, KPI ${kpi.id} belum mencapai target (${activeActualDisplay} vs ${kpi.target}). Diperlukan tindakan perbaikan prioritas tinggi dan pemantauan harian oleh koordinator ${kpi.dept}.`
          : `Belum tersedia data realisasi untuk ${kpi.id} pada periode ${activePeriodLabel}. Pastikan tim ${kpi.dept} melengkapi pengisian di menu Input KPI.`;

  const recommendations =
    activeStatus === "ok"
      ? [
          `Pertahankan SOP pemantauan dan handover shift pada unit ${kpi.dept}.`,
          `Dokumentasikan praktik terbaik ke knowledge base tim untuk menjaga hit rate >= 95%.`,
        ]
      : activeStatus === "na"
        ? [
            `Konfirmasi ketersediaan sumber data (${kpi.sourceData}) pada tim ${kpi.dept}.`,
            `Lengkapi input realisasi bulanan sebelum periode pelaporan dikunci.`,
          ]
        : [
            `Lakukan tinjauan akar masalah (RCA) atas deviasi realisasi pada sumber data ${kpi.sourceData}.`,
            `Tetapkan rencana perbaikan bersama supervisor ${kpi.dept} dan pantau tren harian menuju target ${kpi.target}.`,
          ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail KPI ${kpi.id}`}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col overflow-hidden bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crimson header */}
        <div className="pulse-hero flex items-start justify-between gap-4 px-6 py-5 text-white">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-white/20 px-2 py-0.5 font-mono text-xs font-semibold">
                {kpi.id}
              </span>
              <span className="rounded-md bg-white/20 px-2 py-0.5 text-xs font-semibold">
                {kpi.dept} ({kpi.level})
              </span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 text-xs">
                {kpi.scope}
              </span>
            </div>
            <h2 className="mt-2.5 text-base leading-snug font-bold">
              {kpi.metric}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail KPI"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
          {/* 6 KPI metadata boxes */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-[10px] border border-border bg-card p-3">
              <p className="text-[11px] text-muted-foreground">
                Aktual ({activePeriodLabel})
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {activeActualDisplay}
              </p>
            </div>
            <div className="rounded-[10px] border border-border bg-card p-3">
              <p className="text-[11px] text-muted-foreground">Target SLA</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {kpi.target}
              </p>
            </div>
            <div className="rounded-[10px] border border-border bg-card p-3">
              <p className="text-[11px] text-muted-foreground">Bobot</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {kpi.weight}
              </p>
            </div>
            <div className="rounded-[10px] border border-border bg-card p-3">
              <p className="text-[11px] text-muted-foreground">Pencapaian</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {activeAchievement !== null ? `${activeAchievement}%` : "-"}
              </p>
            </div>
            <div className="rounded-[10px] border border-border bg-card p-3">
              <p className="text-[11px] text-muted-foreground">Hit Rate</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {hitRate !== null ? `${hitRate}%` : "-"}
              </p>
            </div>
            <div className="rounded-[10px] border border-border bg-card p-3">
              <p className="text-[11px] text-muted-foreground">Proyeksi</p>
              <p className="mt-1 font-mono text-sm font-bold text-foreground">
                {forecastDisplay}
              </p>
            </div>
          </div>

          {/* Status strip */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`${activeMeta.chipClass} inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold`}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: activeMeta.dotColor }}
              />
              {activeMeta.label}
            </span>
            <span className="pulse-chip-neutral rounded-full px-2.5 py-1 text-xs font-medium">
              Pengukuran: Bulanan
            </span>
          </div>

          {/* Monthly Trend Chart */}
          <div className="pulse-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                Tren Bulanan ({periods[0]?.year ?? 2026})
              </h3>
              <span className="font-mono text-[11px] text-muted-foreground">
                {isNumericChart ? `Target: ${kpi.target}` : "Pencapaian (%)"}
              </span>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {isNumericChart ? (
                  <AreaChart
                    data={series}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="kpiDrawerFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#E4002B" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#E4002B" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                      domain={
                        kpi.unitType === "pct"
                          ? ["dataMin - 3", 100]
                          : ["auto", "auto"]
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderColor: "var(--border)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "var(--popover-foreground)",
                      }}
                      itemStyle={{ color: "var(--popover-foreground)" }}
                      labelStyle={{ color: "var(--popover-foreground)" }}
                    />
                    {kpi.targetNumeric !== null && (
                      <ReferenceLine
                        y={kpi.targetNumeric}
                        stroke="#D97706"
                        strokeDasharray="5 4"
                        strokeWidth={1.8}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="numericValue"
                      name="Aktual"
                      stroke="#E4002B"
                      strokeWidth={2.5}
                      fill="url(#kpiDrawerFill)"
                      connectNulls
                      dot={{ r: 3, fill: "#E4002B" }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={series}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderColor: "var(--border)",
                        borderRadius: "10px",
                        fontSize: "12px",
                        color: "var(--popover-foreground)",
                      }}
                      itemStyle={{ color: "var(--popover-foreground)" }}
                      labelStyle={{
                        color: "var(--popover-foreground)",
                        fontWeight: 600,
                      }}
                    />
                    <Bar
                      dataKey="achievementPct"
                      name="Pencapaian (%)"
                      fill="#12A150"
                      radius={[5, 5, 0, 0]}
                    >
                      {series.map((entry) => (
                        <Cell
                          key={entry.periodKey}
                          fill={statusMeta(entry.status).hex}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Analysis */}
          <div className="pulse-card p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Activity aria-hidden="true" className="size-4 text-[var(--pulse-red-text)]" />
              Analisis Kinerja
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {analysisText}
            </p>
          </div>

          {/* Recommendation */}
          <div className="pulse-card p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Lightbulb aria-hidden="true" className="size-4 text-[var(--pulse-warn-text)]" />
              Rekomendasi Tindak Lanjut
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
              {recommendations.map((rec, idx) => (
                <li key={idx}>{rec}</li>
              ))}
            </ul>
          </div>

          {/* Definition meta */}
          <div className="pulse-card space-y-1.5 p-4 text-xs text-muted-foreground">
            <p>
              <strong className="text-foreground">Deskripsi:</strong>{" "}
              {kpi.description || "-"}
            </p>
            <p>
              <strong className="text-foreground">Kriteria Scoring:</strong>{" "}
              <span className="font-mono">{kpi.criteria}</span>
            </p>
            <p>
              <strong className="text-foreground">Sumber Data:</strong>{" "}
              {kpi.sourceData}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
