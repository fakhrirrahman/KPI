"use client";

import * as React from "react";
import Link from "next/link";
import {
  Area,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DashboardStatusMix,
  MonthlyTrendPoint,
} from "@/app/api/dashboard/service/dashboard.service";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

interface DashboardChartsProps {
  rangeLabel: string;
  monthlyTrend: MonthlyTrendPoint[];
  statusMix: DashboardStatusMix;
}

const trendChartConfig = {
  totalScore: {
    label: "NSOC",
    color: "var(--chart-1)",
  },
  l1Score: {
    label: "L1",
    color: "var(--chart-2)",
  },
  l2Score: {
    label: "L2",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

const statusChartConfig = {
  achieved: {
    label: "Tercapai",
    color: "var(--pulse-ok)",
  },
  onProgress: {
    label: "Di bawah target",
    color: "var(--pulse-warn)",
  },
  notAchieved: {
    label: "Tidak tercapai",
    color: "var(--pulse-bad)",
  },
  noData: {
    label: "Tanpa data",
    color: "var(--pulse-na)",
  },
} satisfies ChartConfig;

export const DashboardCharts = React.memo(function DashboardCharts({
  rangeLabel,
  monthlyTrend,
  statusMix,
}: DashboardChartsProps) {
  const hasTrendData = monthlyTrend.some((p) => p.filledKpis > 0);
  const totalSlots =
    statusMix.achieved +
    statusMix.onProgress +
    statusMix.notAchieved +
    statusMix.noData;

  const pieData = React.useMemo(() => {
    const raw = [
      {
        key: "achieved",
        name: "Tercapai",
        value: statusMix.achieved,
        fill: "var(--pulse-ok)",
      },
      {
        key: "onProgress",
        name: "Di bawah target",
        value: statusMix.onProgress,
        fill: "var(--pulse-warn)",
      },
      {
        key: "notAchieved",
        name: "Tidak tercapai",
        value: statusMix.notAchieved,
        fill: "var(--pulse-bad)",
      },
      {
        key: "noData",
        name: "Tanpa data",
        value: statusMix.noData,
        fill: "var(--pulse-na)",
      },
    ];
    if (totalSlots === 0) {
      return [
        {
          key: "empty",
          name: "Belum ada KPI",
          value: 1,
          fill: "var(--pulse-na)",
        },
      ];
    }
    return raw.filter((item) => item.value > 0);
  }, [statusMix, totalSlots]);

  const statusRows = [
    {
      key: "achieved",
      label: "Tercapai",
      count: statusMix.achieved,
      chipClass: "pulse-chip-ok",
    },
    {
      key: "onProgress",
      label: "Di bawah target",
      count: statusMix.onProgress,
      chipClass: "pulse-chip-warn",
    },
    {
      key: "notAchieved",
      label: "Tidak tercapai",
      count: statusMix.notAchieved,
      chipClass: "pulse-chip-bad",
    },
    {
      key: "noData",
      label: "Tanpa data",
      count: statusMix.noData,
      chipClass: "pulse-chip-na",
    },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
      {/* Left 8 cols: KPI Index Trend */}
      <section
        aria-label="Tren Indeks KPI"
        className="pulse-card flex min-w-0 flex-col p-5 lg:col-span-8"
      >
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h2 className="m-0 text-[15px] font-semibold text-foreground">
              Tren Indeks KPI
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pencapaian berbobot per level ({rangeLabel})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-[var(--chart-1)]"
              />
              NSOC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-[var(--chart-2)]"
              />
              L1
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-[var(--chart-3)]"
              />
              L2
            </span>
          </div>
        </div>

        {monthlyTrend.length === 0 ? (
          <div className="flex h-[290px] flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <p className="m-0">
              Belum ada periode bulanan pada rentang {rangeLabel}.
            </p>
            <Link
              href="/periods"
              className="text-xs font-semibold text-[var(--pulse-red-text)] underline-offset-4 hover:underline"
            >
              Kelola periode pelaporan
            </Link>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between">
            <ChartContainer
              config={trendChartConfig}
              className="h-[290px] w-full"
            >
              <ComposedChart
                data={monthlyTrend}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="pulseNsocArea"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.18}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 3"
                  className="stroke-border"
                />
                <XAxis
                  dataKey="shortLabel"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  className="text-[11px]"
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  className="font-mono text-[11px]"
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload as
                          | MonthlyTrendPoint
                          | undefined;
                        return row?.label ?? "";
                      }}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="totalScore"
                  name="NSOC"
                  stroke="var(--color-totalScore)"
                  fill="url(#pulseNsocArea)"
                  strokeWidth={3}
                  dot={{ r: 3, fill: "var(--color-totalScore)" }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="l1Score"
                  name="L1"
                  stroke="var(--color-l1Score)"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                  activeDot={{ r: 4.5 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="l2Score"
                  name="L2"
                  stroke="var(--color-l2Score)"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                  activeDot={{ r: 4.5 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ChartContainer>

            {!hasTrendData && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Belum ada realisasi KPI pada rentang {rangeLabel}. Grafik terisi
                otomatis setelah Unit mengisi data di menu Input KPI.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Right 4 cols: KPI Status Mix Donut */}
      <section
        aria-label="Komposisi Status KPI"
        className="pulse-card flex min-w-0 flex-col justify-between p-5 lg:col-span-4"
      >
        <div className="mb-3.5">
          <h2 className="m-0 text-[15px] font-semibold text-foreground">
            Komposisi Status KPI
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {statusMix.measured} KPI terukur
          </p>
        </div>

        <div className="relative mx-auto flex h-[220px] w-full max-w-[240px] items-center justify-center">
          <ChartContainer config={statusChartConfig} className="size-full">
            <PieChart>
              <ChartTooltip
                content={<ChartTooltipContent nameKey="name" hideLabel />}
              />
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius="68%"
                outerRadius="92%"
                paddingAngle={pieData.length > 1 ? 2 : 0}
                stroke="none"
                isAnimationActive={false}
              >
                {pieData.map((entry) => (
                  <Cell key={entry.key} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-[22px] leading-tight font-bold text-foreground tabular-nums">
              {statusMix.achieved}/{statusMix.measured}
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
              Tercapai
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {statusRows.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className={`pulse-chip ${row.chipClass}`}>{row.label}</span>
              <span className="font-mono font-bold text-foreground tabular-nums">
                {row.count}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
});
