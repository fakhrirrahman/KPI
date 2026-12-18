"use client";

import * as React from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CoachingTrendPoint } from "@/app/api/coaching/service/coaching.service";

interface CoachingChartsProps {
  data: CoachingTrendPoint[];
}

export const CoachingCharts = React.memo(function CoachingCharts({
  data,
}: CoachingChartsProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
        Belum ada data periode untuk grafik tren pembinaan.
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            yAxisId="left"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[80, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--popover)",
              borderColor: "var(--border)",
              borderRadius: "10px",
              color: "var(--popover-foreground)",
              fontSize: "12px",
            }}
            labelStyle={{
              color: "var(--popover-foreground)",
              fontWeight: 600,
              marginBottom: "4px",
            }}
            itemStyle={{
              color: "var(--popover-foreground)",
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
            iconType="circle"
          />
          <Bar
            yAxisId="left"
            dataKey="coaching"
            name="Coaching / CFS"
            stackId="cases"
            fill="#3B82F6"
            radius={[0, 0, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Bar
            yAxisId="left"
            dataKey="konseling"
            name="Konseling"
            stackId="cases"
            fill="#8B5CF6"
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Bar
            yAxisId="left"
            dataKey="batl"
            name="BATL"
            stackId="cases"
            fill="#F59E0B"
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Bar
            yAxisId="left"
            dataKey="sp"
            name="SP1 - SP3"
            stackId="cases"
            fill="#E4002B"
            radius={[4, 4, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="kpiIndex"
            name="Indeks KPI (%)"
            stroke="#10B981"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: "#10B981" }}
            connectNulls
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
});
