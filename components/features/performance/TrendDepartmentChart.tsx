"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface TrendSeriesMeta {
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

export interface DepartmentTrendChartProps {
  chartData: Array<Record<string, string | number | null>>;
  series: TrendSeriesMeta[];
  focusedKey: string | null;
  onToggleFocus: (key: string) => void;
  onResetFocus: () => void;
}

export const DepartmentTrendChart = React.memo(function DepartmentTrendChart({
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
    () => (focusedKey ? series.filter((s) => s.key === focusedKey) : series),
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
