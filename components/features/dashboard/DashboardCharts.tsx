"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyTrendPoint } from "@/app/api/dashboard/service/dashboard.service";
import type { UnitGroupScoreSummary } from "@/lib/kpi/scoring";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

interface DashboardChartsProps {
  rangeLabel: string;
  monthlyTrend: MonthlyTrendPoint[];
  groups: UnitGroupScoreSummary[];
}

const trendChartConfig = {
  totalScore: {
    label: "Total Score",
    color: "var(--chart-1)",
  },
  supportingScore: {
    label: "Supporting",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const groupChartConfig = {
  score: {
    label: "Skor Grup",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function DashboardCharts({
  rangeLabel,
  monthlyTrend,
  groups,
}: DashboardChartsProps) {
  const hasTrendData = monthlyTrend.some((p) => p.filledKpis > 0);
  const hasGroupData = groups.length > 0;

  const groupBarData = React.useMemo(
    () =>
      groups.map((g) => ({
        name: g.name,
        score: g.averageScore,
        inTotalScore: g.inTotalScore,
        completionRate: g.completionRate,
      })),
    [groups]
  );

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Chart 1: Monthly Trend */}
      <section
        aria-label="Tren Total Score Bulanan"
        className="flex flex-col justify-between rounded-xl border bg-card p-5 lg:col-span-7"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Tren Total Score Bulanan</h2>
            <p className="text-xs text-muted-foreground">
              Pergerakan skor operasional terhadap Supporting ({rangeLabel}).
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-0.5 w-3.5 rounded-full bg-[var(--chart-1)]"
              />
              Total Score
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-0.5 w-3.5 border-t-2 border-dashed border-[var(--chart-2)]"
              />
              Supporting
            </span>
          </div>
        </div>

        {monthlyTrend.length === 0 ? (
          <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            Tidak ada periode bulanan pada rentang {rangeLabel}.
          </div>
        ) : (
          <div className="relative">
            <ChartContainer config={trendChartConfig} className="h-56 w-full">
              <LineChart
                data={monthlyTrend}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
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
                  className="font-mono text-[11px]"
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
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
                <Line
                  type="monotone"
                  dataKey="totalScore"
                  name="Total Score"
                  stroke="var(--color-totalScore)"
                  strokeWidth={2}
                  dot={{ r: 3, strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="supportingScore"
                  name="Supporting"
                  stroke="var(--color-supportingScore)"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 2.5, strokeWidth: 1.5 }}
                  activeDot={{ r: 4.5 }}
                />
              </LineChart>
            </ChartContainer>

            {!hasTrendData && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Belum ada isian KPI pada rentang {rangeLabel}. Grafik akan
                terisi otomatis saat Unit mulai menginput realisasi.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Chart 2: Group Score Comparison */}
      <section
        aria-label="Perbandingan Skor per Grup Unit"
        className="flex flex-col justify-between rounded-xl border bg-card p-5 lg:col-span-5"
      >
        <div className="mb-4">
          <h2 className="text-sm font-semibold">Perbandingan Skor per Grup</h2>
          <p className="text-xs text-muted-foreground">
            Skor rata-rata setiap grup unit ({rangeLabel}).
          </p>
        </div>

        {!hasGroupData ? (
          <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            Belum ada grup unit aktif.
          </div>
        ) : (
          <ChartContainer config={groupChartConfig} className="h-56 w-full">
            <BarChart
              data={groupBarData}
              layout="vertical"
              margin={{ top: 4, right: 36, left: 4, bottom: 4 }}
            >
              <CartesianGrid
                horizontal={false}
                strokeDasharray="3 3"
                className="stroke-border"
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tickLine={false}
                axisLine={false}
                className="font-mono text-[11px]"
              />
              <YAxis
                type="category"
                dataKey="name"
                width={88}
                tickLine={false}
                axisLine={false}
                className="text-xs"
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                content={<ChartTooltipContent hideLabel />}
              />
              <Bar dataKey="score" radius={[0, 4, 4, 0]} barSize={20}>
                {groupBarData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={
                      entry.inTotalScore ? "var(--chart-1)" : "var(--chart-3)"
                    }
                  />
                ))}
                <LabelList
                  dataKey="score"
                  position="right"
                  formatter={(v: unknown) =>
                    typeof v === "number" ? v.toFixed(1) : String(v ?? "")
                  }
                  className="fill-foreground font-mono text-xs"
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </section>
    </div>
  );
}
