"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ClipboardCheck, MoreHorizontal, RefreshCw } from "lucide-react";
import type { DashboardSummaryResponse } from "@/app/api/dashboard/service/dashboard.service";
import { DashboardCharts } from "@/components/features/dashboard/DashboardCharts";
import { DashboardDateRangeFilter } from "@/components/features/dashboard/DashboardDateRangeFilter";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";

interface DashboardWorkspaceProps {
  initialData: DashboardSummaryResponse;
  hasAllUnitsAccess: boolean;
}

function StatusIndicator({ status }: { status: string }) {
  const color =
    status === "OPEN"
      ? "bg-emerald-500"
      : status === "LOCKED"
        ? "bg-amber-500"
        : "bg-muted-foreground";
  const label =
    status === "OPEN" ? "Open" : status === "LOCKED" ? "Locked" : "Closed";

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}

function ScoreTrack({
  value,
  accent = false,
}: {
  value: number;
  accent?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${
          accent ? "bg-primary" : "bg-foreground/75"
        }`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function DashboardWorkspace({
  initialData,
  hasAllUnitsAccess,
}: DashboardWorkspaceProps) {
  const [data, setData] = React.useState<DashboardSummaryResponse>(initialData);
  const [startDate, setStartDate] = React.useState<string>(
    initialData.range.startDate
  );
  const [endDate, setEndDate] = React.useState<string>(
    initialData.range.endDate
  );
  const [activeGroupTab, setActiveGroupTab] = React.useState<string>("all");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function loadSummary(nextStartDate: string, nextEndDate: string) {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params = new URLSearchParams({
        startDate: nextStartDate,
        endDate: nextEndDate,
      });
      const res = await fetch(`/api/dashboard/summary?${params.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: DashboardSummaryResponse;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal memuat ringkasan KPI.");
      }
      setData(json.data);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Gagal memuat ringkasan KPI.";
      setErrorMessage(msg);
      toast.add({
        title: "Gagal memuat dashboard",
        description: msg,
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }

  function handleRangeChange(nextStartDate: string, nextEndDate: string) {
    setStartDate(nextStartDate);
    setEndDate(nextEndDate);
    void loadSummary(nextStartDate, nextEndDate);
  }

  const { summary, period, range } = data;
  const activePeriodId = period ? String(period.id) : "";
  const includedGroupCount = summary.groups.filter((g) => g.inTotalScore).length;

  const visibleUnits = React.useMemo(() => {
    const groupsToShow =
      activeGroupTab === "all"
        ? summary.groups
        : summary.groups.filter(
            (g) => String(g.unitGroupId) === activeGroupTab
          );

    return groupsToShow.flatMap((g) =>
      g.units.map((u) => ({
        ...u,
        groupName: g.name,
        inTotalScore: g.inTotalScore,
      }))
    );
  }, [summary.groups, activeGroupTab]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            {range.periodCount === 1 && period ? (
              <StatusIndicator status={period.status} />
            ) : (
              <span className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {range.periodCount} periode
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Rekap skor KPI operasional dan progres verifikasi ({range.label}).
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <DashboardDateRangeFilter
            startDate={startDate}
            endDate={endDate}
            onRangeChange={handleRangeChange}
            disabled={isLoading}
          />

          <Button
            variant="outline"
            size="icon"
            onClick={() => void loadSummary(startDate, endDate)}
            disabled={isLoading}
            aria-label="Muat ulang data dashboard"
            title="Muat ulang"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${isLoading ? "animate-spin" : ""}`}
            />
          </Button>

          <Button
            nativeButton={false}
            render={
              <Link
                href={
                  activePeriodId
                    ? `/kpi/entries?periodId=${encodeURIComponent(activePeriodId)}`
                    : "/kpi/entries"
                }
              />
            }
          >
            Input KPI
          </Button>
        </div>
      </div>

      {/* Explicit Error State (R-27) */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground"
        >
          <div className="flex items-center gap-2">
            <AlertCircle
              aria-hidden="true"
              className="size-4 shrink-0 text-destructive"
            />
            <span>{errorMessage}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadSummary(startDate, endDate)}
            disabled={isLoading}
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Asymmetric Scoreboard: Focal point (Total Score) + Readiness */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section
          aria-label="Total Score"
          className="flex flex-col justify-between rounded-xl border bg-card p-5 lg:col-span-5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Total Score Operasional
              </span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {includedGroupCount} grup aktif
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="font-mono text-4xl font-semibold tracking-tight tabular-nums">
                {summary.totalScore.toFixed(2)}
              </span>
              <span className="font-mono text-sm text-muted-foreground">
                / 100
              </span>
            </div>

            <ScoreTrack value={summary.totalScore} accent />
          </div>

          <div className="mt-5 flex items-center justify-between border-t pt-4">
            <div>
              <div className="text-xs font-medium text-foreground">
                Supporting Score
              </div>
              <div className="text-xs text-muted-foreground">
                Dilaporkan terpisah dari Total Score
              </div>
            </div>
            <div className="font-mono text-xl font-semibold tabular-nums">
              {summary.supportingScore.toFixed(2)}
            </div>
          </div>
        </section>

        <section
          aria-label="Progres pengisian dan skor grup"
          className="flex flex-col justify-between rounded-xl border bg-card p-5 lg:col-span-7"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Pengisian Unit
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {summary.completionRate.toFixed(1)}%
                </span>
              </div>
              <ScoreTrack value={summary.completionRate} />
              <div className="font-mono text-xs text-muted-foreground tabular-nums">
                {summary.filledKpis} / {summary.totalKpis} KPI terisi
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Verifikasi Admin
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {summary.checkedRate.toFixed(1)}%
                </span>
              </div>
              <ScoreTrack value={summary.checkedRate} />
              <div className="font-mono text-xs text-muted-foreground tabular-nums">
                {summary.checkedKpis} / {summary.totalKpis} KPI terverifikasi
              </div>
            </div>
          </div>

          {summary.groups.length > 0 && (
            <div className="mt-5 border-t pt-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {summary.groups.map((group) => {
                  const isSelected =
                    activeGroupTab === String(group.unitGroupId);
                  return (
                    <button
                      key={group.unitGroupId}
                      type="button"
                      onClick={() =>
                        setActiveGroupTab(
                          isSelected ? "all" : String(group.unitGroupId)
                        )
                      }
                      aria-pressed={isSelected}
                      className={`rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="truncate text-xs font-medium text-muted-foreground">
                        {group.name}
                      </div>
                      <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                        {group.averageScore.toFixed(1)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                        {group.unitCount} unit
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Question-Driven Charts (Real DB Data) */}
      <DashboardCharts
        rangeLabel={range.label}
        monthlyTrend={data.monthlyTrend}
        groups={summary.groups}
      />

      {/* Unified Tabbed Unit Performance Table */}
      <section aria-label="Rincian performa per unit" className="rounded-xl border bg-card">
        <div className="flex flex-col gap-3 border-b px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={activeGroupTab}
            onValueChange={(val) => setActiveGroupTab(String(val))}
          >
            <TabsList variant="line" className="flex-wrap">
              <TabsTrigger value="all">
                Semua Unit ({summary.totalUnits})
              </TabsTrigger>
              {summary.groups.map((group) => (
                <TabsTrigger
                  key={group.unitGroupId}
                  value={String(group.unitGroupId)}
                >
                  {group.name}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {visibleUnits.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-muted-foreground">
            {hasAllUnitsAccess
              ? "Belum ada unit kerja aktif. Tambahkan unit melalui menu Units & Groups."
              : "Akun kamu belum memiliki unit kerja yang ditetapkan. Hubungi Admin."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Unit</TableHead>
                  <TableHead>Grup</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead className="w-40">Pengisian</TableHead>
                  <TableHead className="text-right">Dicek</TableHead>
                  <TableHead className="text-right">Bobot</TableHead>
                  <TableHead className="text-right">Skor</TableHead>
                  <TableHead className="w-24 pr-5 text-right">
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleUnits.map((unit) => {
                  const detailHref = activePeriodId
                    ? `/kpi/entries?unitId=${unit.unitId}&periodId=${encodeURIComponent(activePeriodId)}`
                    : `/kpi/entries?unitId=${unit.unitId}`;

                  return (
                    <TableRow key={unit.unitId}>
                      <TableCell className="pl-5">
                        <div className="font-medium">{unit.unitName}</div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {unit.unitCode}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{unit.groupName}</div>
                        {!unit.inTotalScore && (
                          <div className="text-xs text-muted-foreground">
                            Supporting
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                          {unit.unitLevel}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex justify-between font-mono text-xs tabular-nums">
                            <span>
                              {unit.filledKpis}/{unit.totalKpis}
                            </span>
                            <span className="text-muted-foreground">
                              {unit.completionRate}%
                            </span>
                          </div>
                          <ScoreTrack value={unit.completionRate} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {unit.checkedKpis}/{unit.totalKpis}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {unit.totalWeight}%
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold tabular-nums">
                        {unit.weightedScore.toFixed(2)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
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
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
