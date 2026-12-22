"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  Lock,
  LockOpen,
  MoreHorizontal,
  Plus,
  ShieldAlert,
} from "lucide-react";
import type { PeriodDto } from "@/app/api/periods/payload/period.payload";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";

interface PeriodsWorkspaceProps {
  initialPeriods: PeriodDto[];
  canManage: boolean;
}

const QUARTERS = [
  { key: "Q1", label: "Q1", range: "Jan - Mar", months: [1, 2, 3] },
  { key: "Q2", label: "Q2", range: "Apr - Jun", months: [4, 5, 6] },
  { key: "Q3", label: "Q3", range: "Jul - Sep", months: [7, 8, 9] },
  { key: "Q4", label: "Q4", range: "Okt - Des", months: [10, 11, 12] },
] as const;

function StatusLabel({ status }: { status: string }) {
  const dot =
    status === "OPEN"
      ? "bg-emerald-500"
      : status === "LOCKED"
        ? "bg-amber-500"
        : "bg-muted-foreground";
  const text =
    status === "OPEN" ? "Open" : status === "LOCKED" ? "Locked" : "Closed";

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {text}
    </span>
  );
}

export function PeriodsWorkspace({
  initialPeriods,
  canManage,
}: PeriodsWorkspaceProps) {
  const router = useRouter();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [periods, setPeriods] = React.useState<PeriodDto[]>(initialPeriods);

  const years = React.useMemo(() => {
    return Array.from(new Set(periods.map((p) => p.year))).sort(
      (a, b) => b - a
    );
  }, [periods]);

  const [selectedYear, setSelectedYear] = React.useState<string>(() => {
    if (years.includes(currentYear)) return String(currentYear);
    return years[0] ? String(years[0]) : String(currentYear);
  });

  const [createOpen, setCreateOpen] = React.useState(false);
  const [year, setYear] = React.useState(String(currentYear));
  const [month, setMonth] = React.useState("1");
  const [label, setLabel] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);

  const refreshPeriods = React.useCallback(async () => {
    const res = await fetch("/api/periods", { cache: "no-store" });
    const json = (await res.json()) as { ok: boolean; data?: PeriodDto[] };
    if (json.ok && json.data) {
      setPeriods(json.data);
    }
    router.refresh();
  }, [router]);

  useRealtimeSync(["periods"], () => {
    void refreshPeriods();
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const targetYear = Number(year);
      const res = await fetch("/api/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: targetYear,
          month: Number(month),
          label: label.trim() || undefined,
          status: "OPEN",
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal membuat periode.");
      }

      toast.add({ title: "Periode dibuat", type: "success" });
      setCreateOpen(false);
      setLabel("");
      setSelectedYear(String(targetYear));
      await refreshPeriods();
    } catch (error) {
      toast.add({
        title: "Gagal membuat periode",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStatusChange(
    period: PeriodDto,
    nextStatus: "OPEN" | "LOCKED" | "CLOSED"
  ) {
    try {
      const res = await fetch(`/api/periods/${period.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal mengubah status periode.");
      }

      toast.add({
        title: `Status ${period.label} diubah ke ${nextStatus}`,
        type: "success",
      });
      await refreshPeriods();
    } catch (error) {
      toast.add({
        title: "Gagal mengubah status",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    }
  }

  const yearPeriods = React.useMemo(
    () =>
      periods
        .filter((p) => String(p.year) === selectedYear)
        .sort((a, b) => a.month - b.month),
    [periods, selectedYear]
  );

  const periodByMonth = React.useMemo(
    () => new Map(yearPeriods.map((p) => [p.month, p])),
    [yearPeriods]
  );

  const spotlightPeriod =
    yearPeriods.find(
      (p) => p.year === currentYear && p.month === currentMonth
    ) ??
    yearPeriods.find((p) => p.status === "OPEN") ??
    yearPeriods[yearPeriods.length - 1] ??
    null;

  const openCount = yearPeriods.filter((p) => p.status === "OPEN").length;
  const lockedCount = yearPeriods.filter((p) => p.status === "LOCKED").length;
  const closedCount = yearPeriods.filter((p) => p.status === "CLOSED").length;

  function renderPeriodActions(period: PeriodDto) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Aksi periode ${period.label}`}
            />
          }
        >
          <MoreHorizontal aria-hidden="true" className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            render={<Link href={`/kpi/entries?periodId=${period.id}`} />}
          >
            <ClipboardCheck aria-hidden="true" />
            Buka Input KPI
          </DropdownMenuItem>

          {canManage && (
            <>
              <DropdownMenuSeparator />
              {period.status !== "OPEN" && (
                <DropdownMenuItem
                  onClick={() => void handleStatusChange(period, "OPEN")}
                >
                  <LockOpen aria-hidden="true" />
                  Buka Periode
                </DropdownMenuItem>
              )}
              {period.status === "OPEN" && (
                <DropdownMenuItem
                  onClick={() => void handleStatusChange(period, "LOCKED")}
                >
                  <Lock aria-hidden="true" />
                  Kunci Periode
                </DropdownMenuItem>
              )}
              {period.status !== "CLOSED" && (
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => void handleStatusChange(period, "CLOSED")}
                >
                  <ShieldAlert aria-hidden="true" />
                  Tutup (Close)
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Periods</h1>
          <p className="text-sm text-muted-foreground">
            Jadwal buka dan kunci pengisian KPI bulanan per kuartal.
          </p>
        </div>

        {canManage && (
          <Button className="shrink-0" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" className="size-4" />
            Tambah Periode
          </Button>
        )}
      </div>

      {/* Year Tabs + Summary Counts */}
      <div className="flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
        {years.length > 0 ? (
          <Tabs
            value={selectedYear}
            onValueChange={(val) => setSelectedYear(String(val))}
          >
            <TabsList variant="line">
              {years.map((y) => (
                <TabsTrigger key={y} value={String(y)} className="font-mono">
                  {y}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        ) : (
          <span className="text-sm text-muted-foreground">
            Belum ada periode terdaftar.
          </span>
        )}

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span>
            <strong className="font-mono text-foreground tabular-nums">
              {openCount}
            </strong>{" "}
            Open
          </span>
          <span>
            <strong className="font-mono text-foreground tabular-nums">
              {lockedCount}
            </strong>{" "}
            Locked
          </span>
          <span>
            <strong className="font-mono text-foreground tabular-nums">
              {closedCount}
            </strong>{" "}
            Closed
          </span>
        </div>
      </div>

      {/* Focal Point: Active / Current Period Strip */}
      {spotlightPeriod && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-primary/35 bg-card px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded bg-primary/15 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
              {spotlightPeriod.year}-
              {String(spotlightPeriod.month).padStart(2, "0")}
            </span>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-base font-semibold">
                  {spotlightPeriod.label}
                </span>
                <StatusLabel status={spotlightPeriod.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                Periode berjalan pada tahun {selectedYear}.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={
                <Link href={`/kpi/entries?periodId=${spotlightPeriod.id}`} />
              }
            >
              Buka Input KPI
            </Button>
            {renderPeriodActions(spotlightPeriod)}
          </div>
        </div>
      )}

      {/* Unified Quarterly Ledger (1 surface, 2x2 quarters, no 12 floating cards) */}
      {yearPeriods.length === 0 ? (
        <div className="rounded-xl border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          Belum ada periode untuk tahun {selectedYear}.
        </div>
      ) : (
        <section
          aria-label={`Jadwal kuartal tahun ${selectedYear}`}
          className="overflow-hidden rounded-xl border bg-card"
        >
          <div className="grid divide-y md:grid-cols-2 md:divide-y-0">
            {QUARTERS.map((quarter, qIndex) => {
              const quarterPeriods = quarter.months
                .map((m) => periodByMonth.get(m))
                .filter((p): p is PeriodDto => p !== undefined);

              const borderClasses = [
                qIndex % 2 === 1 ? "md:border-l" : "",
                qIndex >= 2 ? "md:border-t" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <div key={quarter.key} className={borderClasses}>
                  <div className="flex items-center justify-between border-b bg-muted/30 px-5 py-2.5">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {quarter.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {quarter.range}
                    </span>
                  </div>

                  {quarterPeriods.length === 0 ? (
                    <div className="px-5 py-6 text-xs text-muted-foreground">
                      Belum ada periode di {quarter.label}.
                    </div>
                  ) : (
                    <ul className="divide-y">
                      {quarterPeriods.map((period) => {
                        const monthName = period.label.replace(/\s+\d{4}$/, "");
                        const isCurrent =
                          period.year === currentYear &&
                          period.month === currentMonth;

                        return (
                          <li
                            key={period.id}
                            className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/30"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="w-6 font-mono text-xs text-muted-foreground tabular-nums">
                                {String(period.month).padStart(2, "0")}
                              </span>
                              <span
                                className={`truncate text-sm ${
                                  isCurrent
                                    ? "font-semibold text-primary"
                                    : "font-medium text-foreground"
                                }`}
                              >
                                {monthName}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-4">
                              {period.lockedAt && (
                                <span className="hidden font-mono text-[11px] text-muted-foreground tabular-nums sm:inline">
                                  {new Date(period.lockedAt).toLocaleDateString(
                                    "id-ID",
                                    { day: "2-digit", month: "short" }
                                  )}
                                </span>
                              )}
                              <StatusLabel status={period.status} />
                              {renderPeriodActions(period)}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Create Period Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Periode Bulanan</DialogTitle>
            <DialogDescription>
              Kombinasi tahun dan bulan harus unik.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="period-year">Tahun</Label>
                <Input
                  id="period-year"
                  type="number"
                  min={2020}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="period-month">Bulan (1-12)</Label>
                <Input
                  id="period-month"
                  type="number"
                  min={1}
                  max={12}
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="period-label">Label (Opsional)</Label>
              <Input
                id="period-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Kosongkan untuk auto (mis. Januari 2027)"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
