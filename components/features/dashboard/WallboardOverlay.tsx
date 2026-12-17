"use client";

import * as React from "react";
import { Pause, Play, SkipForward, X } from "lucide-react";
import {
  Area,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardSummaryResponse } from "@/app/api/dashboard/service/dashboard.service";
import { BrandLogo } from "@/components/layouts/BrandLogo";
import { NetworkCanvas } from "@/components/layouts/NetworkCanvas";

interface WallboardOverlayProps {
  open: boolean;
  onClose: () => void;
  data: DashboardSummaryResponse;
}

function maturityLabel(score: number): string {
  if (score >= 98) return "Optimal";
  if (score >= 95) return "Unggul";
  if (score >= 90) return "Mapan";
  if (score >= 80) return "Berkembang";
  return "Awal";
}

function scoreColorClass(score: number, hasData: boolean): string {
  if (!hasData) return "text-[#9AA0B4]";
  if (score >= 95) return "text-[#2BD47D]";
  if (score >= 80) return "text-[#FFB72B]";
  return "text-[#FF3B5C]";
}

function scoreBorderColor(score: number, hasData: boolean): string {
  if (!hasData) return "#9AA0B4";
  if (score >= 95) return "#2BD47D";
  if (score >= 80) return "#FFB72B";
  return "#FF3B5C";
}

export function WallboardOverlay({
  open,
  onClose,
  data,
}: WallboardOverlayProps) {
  const [slide, setSlide] = React.useState(0);
  const [playing, setPlaying] = React.useState(() => {
    if (typeof window === "undefined") return true;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [now, setNow] = React.useState<Date | null>(null);
  const exitBtnRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!open) return;

    exitBtnRef.current?.focus();

    const tick = () => setNow(new Date());
    const initId = window.setTimeout(tick, 0);
    const clockId = window.setInterval(tick, 1000);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(initId);
      window.clearInterval(clockId);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  React.useEffect(() => {
    if (!open || !playing) return;
    const timer = window.setInterval(() => {
      setSlide((prev) => (prev + 1) % 3);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [open, playing]);

  if (!open) return null;

  const { summary, levels, statusMix, watchlist, monthlyTrend, range } = data;
  const allUnits = summary.groups.flatMap((g) =>
    g.units.map((u) => ({ ...u, groupName: g.name }))
  );
  const hasOverallData = summary.filledKpis > 0;
  const gaugeColor =
    !hasOverallData
      ? "#9AA0B4"
      : summary.totalScore >= 98
        ? "#2BD47D"
        : summary.totalScore >= 95
          ? "#A58BFF"
          : summary.totalScore >= 90
            ? "#FFB72B"
            : "#FF3B5C";
  const gaugeData = [
    { name: "Skor", value: Math.max(0, Math.min(100, summary.totalScore)) },
    {
      name: "Sisa",
      value: Math.max(0, 100 - Math.max(0, Math.min(100, summary.totalScore))),
    },
  ];
  const onTargetPct =
    statusMix.measured > 0
      ? Math.round((statusMix.achieved / statusMix.measured) * 100)
      : null;

  const tickerItems: string[] = [];
  tickerItems.push(
    `Indeks KPI NSOC (${range.label}): ${summary.totalScore.toFixed(2)}% | Maturitas ${maturityLabel(summary.totalScore)}`
  );
  tickerItems.push(
    `Pengisian KPI: ${summary.filledKpis}/${summary.totalKpis} (${summary.completionRate.toFixed(1)}%) | Terverifikasi: ${summary.checkedKpis}`
  );
  for (const w of watchlist.slice(0, 6)) {
    tickerItems.push(
      `[${w.achievementStatus === "NOT_ACHIEVED" ? "KRITIS" : "WASPADA"}] ${w.metric} (${w.unitName}): Aktual ${w.actualValue || "-"} vs Target ${w.target} (${w.score.toFixed(0)}%)`
    );
  }
  if (watchlist.length === 0) {
    tickerItems.push(
      hasOverallData
        ? "Seluruh KPI terukur berada pada kondisi sesuai target."
        : "Belum ada realisasi KPI terisi pada periode terpilih."
    );
  }

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Mode Wallboard NOC NSOC PULSE"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#07080D] text-[#F1F2F7]"
      style={{
        backgroundImage:
          "radial-gradient(1200px 600px at 10% -10%, rgba(228,0,43,0.35), transparent 60%), radial-gradient(900px 500px at 110% 110%, rgba(155,0,34,0.35), transparent 60%)",
      }}
    >
      <NetworkCanvas
        color="255,45,74"
        paused={!playing}
        className="opacity-25"
      />

      {/* Topbar */}
      <header className="relative z-10 flex flex-wrap items-center gap-4 border-b border-white/10 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <BrandLogo size="md" inverted showSubtitle={false} />
          <div className="hidden border-l border-white/15 pl-3 text-xs text-[#AEB3C6] md:block">
            {range.label}
          </div>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full bg-[#2BD47D]/15 px-3 py-1 text-xs font-semibold text-[#2BD47D]">
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-[#2BD47D]"
          />
          LIVE
        </span>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide Wallboard">
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={slide === idx}
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setSlide(idx)}
              className="py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span
                className={`block h-1 w-7 rounded-full transition-colors ${
                  slide === idx ? "bg-[#FF2D4A]" : "bg-white/25"
                }`}
              />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Jeda rotasi wallboard" : "Putar rotasi wallboard"}
            title={playing ? "Jeda" : "Putar"}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3 text-sm text-white transition-colors hover:bg-[#E4002B]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {playing ? (
              <Pause aria-hidden="true" className="size-4" />
            ) : (
              <Play aria-hidden="true" className="size-4" />
            )}
            <span className="hidden sm:inline">
              {playing ? "Jeda" : "Putar"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSlide((s) => (s + 1) % 3)}
            aria-label="Slide berikutnya"
            title="Berikutnya"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3 text-sm text-white transition-colors hover:bg-[#E4002B]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <SkipForward aria-hidden="true" className="size-4" />
          </button>

          <button
            ref={exitBtnRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-white/15 bg-white/10 px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#E4002B]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X aria-hidden="true" className="size-4" />
            <span>Keluar</span>
          </button>
        </div>

        <div className="ml-auto hidden text-right lg:block">
          <b className="block font-mono text-[28px] leading-none font-semibold tracking-wider tabular-nums">
            {now ? now.toLocaleTimeString("en-GB") : "--:--:--"}
          </b>
          <small className="mt-1 block text-xs text-[#9AA0B4]">
            {now
              ? now.toLocaleDateString("id-ID", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : range.label}
          </small>
        </div>
      </header>

      {/* Body */}
      <div className="relative z-10 flex-1 overflow-y-auto p-5 sm:p-8">
        {slide === 0 && (
          <div className="grid h-full grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Overall Gauge */}
            <div className="flex flex-col rounded-[20px] border border-white/10 bg-white/5 p-5 backdrop-blur-[6px] lg:col-span-5">
              <h2 className="m-0 mb-3 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
                Indeks KPI Keseluruhan
              </h2>
              <div className="relative mx-auto h-[220px] w-full max-w-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gaugeData}
                      dataKey="value"
                      cx="50%"
                      cy="82%"
                      startAngle={180}
                      endAngle={0}
                      innerRadius="72%"
                      outerRadius="98%"
                      stroke="none"
                    >
                      <Cell fill={gaugeColor} />
                      <Cell fill="rgba(255,255,255,0.08)" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center">
                  <div className="font-mono text-5xl leading-none font-bold tabular-nums sm:text-[56px]">
                    {hasOverallData ? `${summary.totalScore.toFixed(1)}%` : "-"}
                  </div>
                  <div className="mt-1.5 text-sm text-[#AEB3C6]">
                    Maturitas Operasi:{" "}
                    <b className="text-white">
                      {hasOverallData ? maturityLabel(summary.totalScore) : "-"}
                    </b>
                  </div>
                </div>
              </div>
            </div>

            {/* Status Counters */}
            <div className="flex flex-col rounded-[20px] border border-white/10 bg-white/5 p-5 backdrop-blur-[6px] lg:col-span-4">
              <h2 className="m-0 mb-3 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
                Status KPI
              </h2>
              <div className="grid flex-1 grid-cols-2 content-center gap-5">
                <div>
                  <div className="font-mono text-[42px] leading-none font-bold text-[#2BD47D] tabular-nums">
                    {statusMix.achieved}
                  </div>
                  <div className="mt-1 text-sm text-[#AEB3C6]">Tercapai</div>
                </div>
                <div>
                  <div className="font-mono text-[42px] leading-none font-bold text-[#FFB72B] tabular-nums">
                    {statusMix.onProgress}
                  </div>
                  <div className="mt-1 text-sm text-[#AEB3C6]">
                    Di bawah target
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[42px] leading-none font-bold text-[#FF3B5C] tabular-nums">
                    {statusMix.notAchieved}
                  </div>
                  <div className="mt-1 text-sm text-[#AEB3C6]">
                    Tidak tercapai
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[42px] leading-none font-bold text-[#9AA0B4] tabular-nums">
                    {statusMix.noData}
                  </div>
                  <div className="mt-1 text-sm text-[#AEB3C6]">Tanpa data</div>
                </div>
              </div>
            </div>

            {/* L1 / L2 / On-Target */}
            <div className="flex flex-col rounded-[20px] border border-white/10 bg-white/5 p-5 backdrop-blur-[6px] lg:col-span-3">
              <h2 className="m-0 mb-3 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
                L1 &middot; L2 &middot; Tercapai
              </h2>
              <div className="grid flex-1 content-center gap-4">
                <div>
                  <span className="text-xs text-[#AEB3C6]">Indeks L1</span>
                  <div
                    className={`font-mono text-4xl leading-tight font-bold tabular-nums ${scoreColorClass(levels.l1.score, levels.l1.filledKpis > 0)}`}
                  >
                    {levels.l1.filledKpis > 0
                      ? `${levels.l1.score.toFixed(2)}%`
                      : "-"}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-[#AEB3C6]">Indeks L2</span>
                  <div
                    className={`font-mono text-4xl leading-tight font-bold tabular-nums ${scoreColorClass(levels.l2.score, levels.l2.filledKpis > 0)}`}
                  >
                    {levels.l2.filledKpis > 0
                      ? `${levels.l2.score.toFixed(2)}%`
                      : "-"}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-[#AEB3C6]">
                    KPI Mencapai Target
                  </span>
                  <div className="font-mono text-4xl leading-tight font-bold text-[#2BD47D] tabular-nums">
                    {onTargetPct !== null ? `${onTargetPct}%` : "-"}
                  </div>
                </div>
              </div>
            </div>

            {/* Department Grid */}
            <div className="flex flex-col rounded-[20px] border border-white/10 bg-white/5 p-5 backdrop-blur-[6px] lg:col-span-12">
              <h2 className="m-0 mb-3 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
                Departemen &amp; Unit
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {allUnits.map((unit) => {
                  const hasData = unit.filledKpis > 0;
                  return (
                    <div
                      key={unit.unitId}
                      style={{
                        borderLeftColor: scoreBorderColor(
                          unit.weightedScore,
                          hasData
                        ),
                      }}
                      className="rounded-[14px] border-l-[5px] bg-white/5 p-3.5"
                    >
                      <span className="block text-xs text-[#AEB3C6]">
                        {unit.unitName} &middot; {unit.unitLevel}
                      </span>
                      <b className="my-1 block font-mono text-[28px] leading-tight font-bold text-white tabular-nums">
                        {hasData ? `${unit.weightedScore.toFixed(1)}%` : "-"}
                      </b>
                      <span className="text-xs text-[#9AA0B4]">
                        {unit.filledKpis}/{unit.totalKpis} KPI terukur
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {slide === 1 && (
          <div className="grid h-full grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col rounded-[20px] border border-white/10 bg-white/5 p-5 backdrop-blur-[6px] lg:col-span-6">
              <h2 className="m-0 mb-3 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
                Daftar Pantauan Prioritas
              </h2>
              <div className="flex-1 divide-y divide-white/10">
                {watchlist.length > 0 ? (
                  watchlist.slice(0, 7).map((item) => {
                    const isCritical = item.achievementStatus === "NOT_ACHIEVED";
                    return (
                      <div
                        key={item.entryId}
                        className="flex items-center gap-3.5 py-3 text-[15px]"
                      >
                        <span
                          aria-hidden="true"
                          className={`size-3 shrink-0 rounded-full ${
                            isCritical ? "bg-[#FF3B5C]" : "bg-[#FFB72B]"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-white">
                            {item.metric}
                          </div>
                          <div className="text-xs text-[#9AA0B4]">
                            {item.unitName} &middot; {item.unitLevel} &middot;{" "}
                            {item.actualValue || "-"} vs {item.target}
                          </div>
                        </div>
                        <b
                          className={`font-mono text-base tabular-nums ${
                            isCritical ? "text-[#FF3B5C]" : "text-[#FFB72B]"
                          }`}
                        >
                          {item.score.toFixed(0)}%
                        </b>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-base text-[#2BD47D]">
                    {hasOverallData
                      ? "Seluruh KPI terukur mencapai target pada periode ini."
                      : "Belum ada data realisasi KPI pada periode terpilih."}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col rounded-[20px] border border-white/10 bg-white/5 p-5 backdrop-blur-[6px] lg:col-span-6">
              <h2 className="m-0 mb-3 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
                Kesiapan &amp; Pengisian Unit
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {allUnits.map((unit) => {
                  const hasData = unit.filledKpis > 0;
                  return (
                    <div
                      key={unit.unitId}
                      className="rounded-[18px] border border-white/10 bg-white/5 p-4"
                    >
                      <small className="block text-xs text-[#AEB3C6]">
                        {unit.unitName} &middot; {unit.groupName}
                      </small>
                      <div
                        className={`mt-1 font-mono text-4xl font-bold tabular-nums ${scoreColorClass(unit.weightedScore, hasData)}`}
                      >
                        {hasData ? `${unit.weightedScore.toFixed(1)}%` : "-"}
                      </div>
                      <div className="mt-1.5 text-xs text-[#9AA0B4]">
                        Terisi {unit.filledKpis}/{unit.totalKpis} &middot;
                        Verifikasi {unit.checkedKpis}/{unit.totalKpis}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {slide === 2 && (
          <div className="flex h-full min-h-[380px] flex-col rounded-[20px] border border-white/10 bg-white/5 p-6 backdrop-blur-[6px]">
            <h2 className="m-0 mb-4 text-xs font-medium tracking-[1px] text-[#AEB3C6] uppercase">
              Tren Indeks KPI ({range.label})
            </h2>
            <div className="min-h-[320px] flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={monthlyTrend}
                  margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="rgba(255,255,255,0.08)"
                  />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fill: "#AEB3C6", fontSize: 13 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: "#AEB3C6", fontSize: 13 }}
                    tickFormatter={(v) => `${v}%`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#131722",
                      border: "1px solid #252B3B",
                      borderRadius: "10px",
                      color: "#ECEEF5",
                    }}
                    labelStyle={{ color: "#ECEEF5", fontWeight: 600 }}
                    itemStyle={{ color: "#ECEEF5" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalScore"
                    name="NSOC"
                    stroke="#FF2D4A"
                    fill="rgba(255,45,74,0.16)"
                    strokeWidth={4}
                    dot={{ r: 4, fill: "#FF2D4A" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="l1Score"
                    name="L1"
                    stroke="#FFB72B"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="l2Score"
                    name="L2"
                    stroke="#4C8DFF"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Insight Ticker */}
      <footer className="relative z-10 flex h-[52px] items-center overflow-hidden border-t border-white/10 bg-[#E4002B]/15">
        <div className="z-10 flex h-full shrink-0 items-center bg-[image:var(--pulse-grad)] px-5 text-xs font-bold tracking-[1px] text-white uppercase">
          INSIGHT
        </div>
        <div className="relative flex-1 overflow-hidden">
          <div
            className={`pulse-ticker-track inline-flex whitespace-nowrap pl-[100%] text-[15px] text-[#F1F2F7] ${
              !playing ? "pulse-ticker-paused" : ""
            }`}
          >
            {tickerItems.map((line, idx) => (
              <span key={idx} className="mr-14">
                {line}
              </span>
            ))}
          </div>
        </div>
      </footer>
    </section>
  );
}
