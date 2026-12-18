"use client";

import * as React from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Lock,
  MoreHorizontal,
  RotateCcw,
  Search,
} from "lucide-react";
import type { KpiDefinitionDto } from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
import type { KpiEntryDto } from "@/app/api/kpi-entries/payload/kpi-entry.payload";
import type { PeriodDto } from "@/app/api/periods/payload/period.payload";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { usePagination } from "@/hooks/use-pagination";
import {
  evaluateScoring,
  formatTierCondition,
  roundScore,
  summarizeScoringScheme,
} from "@/lib/kpi/scoring";

function achievementMeta(status: string): { label: string; chipClass: string } {
  switch (status) {
    case "ACHIEVED":
      return { label: "Tercapai", chipClass: "pulse-chip-ok" };
    case "ON_PROGRESS":
      return { label: "Di bawah target", chipClass: "pulse-chip-warn" };
    case "NOT_ACHIEVED":
      return { label: "Tidak tercapai", chipClass: "pulse-chip-bad" };
    default:
      return { label: "Tanpa data", chipClass: "pulse-chip-na" };
  }
}

function verificationMeta(entry: KpiEntryDto | undefined): {
  label: string;
  chipClass: string;
} {
  if (!entry) {
    return { label: "Belum diisi", chipClass: "pulse-chip-na" };
  }
  if (entry.isChecked) {
    return { label: "Terverifikasi", chipClass: "pulse-chip-ok" };
  }
  if (entry.status === "REVISION") {
    return { label: "Revisi", chipClass: "pulse-chip-bad" };
  }
  if (entry.status === "SUBMITTED") {
    return { label: "Terkirim", chipClass: "pulse-chip-warn" };
  }
  return { label: "Draft", chipClass: "pulse-chip-na" };
}

interface KpiEntriesWorkspaceProps {
  periods: PeriodDto[];
  units: UnitDto[];
  definitions: KpiDefinitionDto[];
  initialEntries: KpiEntryDto[];
  initialPeriodId: number | null;
  initialUnitId: number | null;
  canCreateOrUpdate: boolean;
  canCheck: boolean;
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

export function KpiEntriesWorkspace({
  periods,
  units,
  definitions,
  initialEntries,
  initialPeriodId,
  initialUnitId,
  canCreateOrUpdate,
  canCheck,
}: KpiEntriesWorkspaceProps) {
  const [selectedPeriodId, setSelectedPeriodId] = React.useState<string>(
    initialPeriodId ? String(initialPeriodId) : periods[0] ? String(periods[0].id) : ""
  );
  const [selectedUnitId, setSelectedUnitId] = React.useState<string>(
    initialUnitId ? String(initialUnitId) : units[0] ? String(units[0].id) : ""
  );
  const [entries, setEntries] = React.useState<KpiEntryDto[]>(initialEntries);
  const [search, setSearch] = React.useState("");
  const deferredSearch = React.useDeferredValue(search);
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const entriesCacheRef = React.useRef<Map<string, KpiEntryDto[]>>(
    new Map(
      initialPeriodId
        ? [[`${initialPeriodId}:${initialUnitId ?? ""}`, initialEntries]]
        : []
    )
  );
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Input / Edit Entry dialog
  const [entryDialogOpen, setEntryDialogOpen] = React.useState(false);
  const [activeDef, setActiveDef] = React.useState<KpiDefinitionDto | null>(null);
  const [actualValue, setActualValue] = React.useState("");
  const [score, setScore] = React.useState("0");
  const [achievementStatus, setAchievementStatus] = React.useState<
    "ACHIEVED" | "NOT_ACHIEVED" | "ON_PROGRESS" | "NA"
  >("ON_PROGRESS");
  const [remark, setRemark] = React.useState("");
  const [entryStatus, setEntryStatus] = React.useState<"DRAFT" | "SUBMITTED">(
    "SUBMITTED"
  );
  const [saving, setSaving] = React.useState(false);

  // Admin Check / Revision dialog
  const [checkDialogOpen, setCheckDialogOpen] = React.useState(false);
  const [checkingEntry, setCheckingEntry] = React.useState<KpiEntryDto | null>(
    null
  );
  const [reviewNote, setReviewNote] = React.useState("");
  const [checking, setChecking] = React.useState(false);

  const selectedPeriod = periods.find(
    (p) => String(p.id) === selectedPeriodId
  );
  const isPeriodOpen = selectedPeriod?.status === "OPEN";
  const isPeriodClosed = selectedPeriod?.status === "CLOSED";

  async function fetchEntries(
    periodId: string,
    unitId: string,
    force = false
  ) {
    if (!periodId) return;
    const cacheKey = `${periodId}:${unitId}`;
    if (!force) {
      const cached = entriesCacheRef.current.get(cacheKey);
      if (cached) {
        abortRef.current?.abort();
        setLoadError(null);
        setEntries(cached);
        return;
      }
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setLoadError(null);
    try {
      const qs = new URLSearchParams({ periodId, limit: "100" });
      if (unitId) qs.set("unitId", unitId);

      const res = await fetch(`/api/kpi-entries?${qs.toString()}`, {
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: KpiEntryDto[];
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal memuat isian KPI.");
      }
      entriesCacheRef.current.set(cacheKey, json.data);
      setEntries(json.data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      const msg =
        error instanceof Error ? error.message : "Gagal memuat isian KPI.";
      setLoadError(msg);
      toast.add({
        title: "Gagal memuat isian KPI",
        description: msg,
        type: "error",
      });
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }

  function handlePeriodChange(value: string) {
    setSelectedPeriodId(value);
    void fetchEntries(value, selectedUnitId);
  }

  function handleUnitChange(value: string) {
    setSelectedUnitId(value);
    void fetchEntries(selectedPeriodId, value);
  }

  const entryByDefId = React.useMemo(
    () => new Map(entries.map((e) => [e.kpiDefinitionId, e])),
    [entries]
  );

  const unitDefinitions = React.useMemo(
    () =>
      definitions.filter(
        (d) => d.isActive && String(d.unitId) === selectedUnitId
      ),
    [definitions, selectedUnitId]
  );

  const filteredDefinitions = React.useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return unitDefinitions;
    return unitDefinitions.filter(
      (d) =>
        d.code.toLowerCase().includes(q) ||
        d.metric.toLowerCase().includes(q) ||
        d.service.toLowerCase().includes(q) ||
        d.scope.toLowerCase().includes(q) ||
        d.target.toLowerCase().includes(q)
    );
  }, [unitDefinitions, deferredSearch]);

  const defPagination = usePagination(filteredDefinitions, 10);

  const entryStats = React.useMemo(() => {
    let filled = 0;
    let checked = 0;
    let earnedScore = 0;
    let totalWeight = 0;

    for (const def of unitDefinitions) {
      const entry = entryByDefId.get(def.id);
      if (entry) {
        filled++;
        if (entry.isChecked) checked++;
        earnedScore += entry.score;
        totalWeight += entry.weightSnapshot || def.weight;
      }
    }

    const weightedPct =
      totalWeight > 0
        ? roundScore(Math.min(100, (earnedScore / totalWeight) * 100), 1)
        : 0;

    return {
      total: unitDefinitions.length,
      filled,
      checked,
      weightedPct,
    };
  }, [unitDefinitions, entryByDefId]);

  function handleActualValueChange(nextVal: string) {
    setActualValue(nextVal);
    if (!activeDef?.scoringScheme) return;
    const evaluation = evaluateScoring(
      activeDef.scoringScheme,
      nextVal,
      activeDef.weight
    );
    if (evaluation.matched) {
      setScore(String(evaluation.earnedScore));
      setAchievementStatus(evaluation.achievementStatus);
    }
  }

  const liveScoringEval = React.useMemo(() => {
    if (!activeDef?.scoringScheme) return null;
    return evaluateScoring(
      activeDef.scoringScheme,
      actualValue,
      activeDef.weight
    );
  }, [activeDef, actualValue]);

  function openEntryDialog(def: KpiDefinitionDto) {
    const existing = entryByDefId.get(def.id);
    setActiveDef(def);
    setActualValue(existing?.actualValue ?? "");
    setScore(existing ? String(existing.score) : "0");
    setAchievementStatus(
      (existing?.achievementStatus as
        | "ACHIEVED"
        | "NOT_ACHIEVED"
        | "ON_PROGRESS"
        | "NA") || "ON_PROGRESS"
    );
    setRemark(existing?.remark ?? "");
    setEntryStatus(existing?.status === "DRAFT" ? "DRAFT" : "SUBMITTED");
    setEntryDialogOpen(true);
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDef || !selectedPeriodId) return;

    setSaving(true);
    try {
      const res = await fetch("/api/kpi-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kpiDefinitionId: activeDef.id,
          periodId: Number(selectedPeriodId),
          actualValue: actualValue.trim() || null,
          score: Number(score),
          achievementStatus,
          remark: remark.trim() || null,
          status: entryStatus,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal menyimpan isian KPI.");
      }

      toast.add({
        title: `KPI ${activeDef.code} tersimpan`,
        type: "success",
      });
      setEntryDialogOpen(false);
      await fetchEntries(selectedPeriodId, selectedUnitId, true);
    } catch (error) {
      toast.add({
        title: "Gagal menyimpan isian KPI",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  function openCheckDialog(entry: KpiEntryDto) {
    setCheckingEntry(entry);
    setReviewNote(entry.reviewNote ?? "");
    setCheckDialogOpen(true);
  }

  async function handleCheckDecision(isChecked: boolean) {
    if (!checkingEntry) return;
    setChecking(true);
    try {
      const res = await fetch(`/api/kpi-entries/${checkingEntry.id}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isChecked,
          reviewNote: reviewNote.trim() || null,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal memverifikasi isian KPI.");
      }

      toast.add({
        title: isChecked ? "KPI terverifikasi" : "KPI diminta revisi",
        type: "success",
      });
      setCheckDialogOpen(false);
      await fetchEntries(selectedPeriodId, selectedUnitId, true);
    } catch (error) {
      toast.add({
        title: "Verifikasi gagal",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setChecking(false);
    }
  }

  const selectedUnit = units.find((u) => String(u.id) === selectedUnitId);

  const availableYears = React.useMemo(
    () =>
      Array.from(new Set(periods.map((p) => p.year))).sort((a, b) => b - a),
    [periods]
  );

  const selectedYear =
    selectedPeriod?.year ?? availableYears[0] ?? new Date().getFullYear();

  const periodsInSelectedYear = React.useMemo(
    () =>
      periods
        .filter((p) => p.year === selectedYear)
        .sort((a, b) => a.month - b.month),
    [periods, selectedYear]
  );

  function handleYearChange(nextYearStr: string) {
    const nextYear = Number(nextYearStr);
    const yearPeriods = periods
      .filter((p) => p.year === nextYear)
      .sort((a, b) => a.month - b.month);
    if (yearPeriods.length === 0) return;

    const currentMonth = selectedPeriod?.month;
    const matched =
      yearPeriods.find((p) => p.month === currentMonth) ?? yearPeriods[0]!;
    void handlePeriodChange(String(matched.id));
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <span className="text-xs leading-relaxed text-muted-foreground">
          Isi realisasi bulanan sesuai unit kerja yang dipegang dan pantau
          status verifikasi Admin.
        </span>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          <Select
            value={String(selectedYear)}
            onValueChange={(v) => {
              if (v) handleYearChange(v);
            }}
            disabled={availableYears.length === 0}
          >
            <SelectTrigger
              aria-label="Pilih tahun pelaporan"
              className="h-10 w-28 rounded-[10px] font-mono"
            >
              <SelectValue>{selectedYear}</SelectValue>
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
              if (v) handlePeriodChange(v);
            }}
            disabled={periodsInSelectedYear.length === 0}
          >
            <SelectTrigger
              aria-label="Pilih bulan pelaporan"
              className="h-10 w-40 rounded-[10px]"
            >
              <SelectValue>
                {selectedPeriod
                  ? (MONTH_NAMES_ID[selectedPeriod.month - 1] ??
                    selectedPeriod.label)
                  : "Pilih bulan"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {periodsInSelectedYear.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {MONTH_NAMES_ID[p.month - 1] ?? p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedUnitId}
            onValueChange={(v) => {
              if (v) handleUnitChange(v);
            }}
            disabled={units.length === 0}
          >
            <SelectTrigger
              aria-label="Pilih unit kerja"
              className="h-10 w-52 rounded-[10px]"
            >
              <SelectValue>
                {selectedUnit
                  ? `${selectedUnit.name} (${selectedUnit.level})`
                  : "Pilih unit"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {units.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>
                  {u.name} ({u.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 4 Summary Tiles matching Master KPI & Master Scoring */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="pulse-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Total KPI Unit
          </span>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground tabular-nums">
            {entryStats.total}
          </div>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            {selectedUnit ? `Indikator aktif ${selectedUnit.name}` : "Belum ada unit"}
          </p>
        </div>

        <div className="pulse-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Realisasi Terisi
          </span>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground tabular-nums">
            {entryStats.filled}
            <span className="text-sm font-medium text-muted-foreground">
              {" "}
              / {entryStats.total}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            {selectedPeriod ? `Periode ${selectedPeriod.label}` : "Pilih periode"}
          </p>
        </div>

        <div className="pulse-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Terverifikasi Admin
          </span>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground tabular-nums">
            {entryStats.checked}
            <span className="text-sm font-medium text-muted-foreground">
              {" "}
              / {entryStats.total}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            Status sudah dicek & disetujui
          </p>
        </div>

        <div className="pulse-card p-4">
          <span className="text-xs font-medium text-muted-foreground">
            Skor Berbobot Unit
          </span>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground tabular-nums">
            {entryStats.filled > 0 ? `${entryStats.weightedPct.toFixed(1)}%` : "-"}
          </div>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            Akumulasi skor dari KPI terisi
          </p>
        </div>
      </div>

      {units.length === 0 && (
        <div className="pulse-chip-warn flex items-center gap-2 rounded-[12px] border border-amber-500/30 px-4 py-3 text-xs font-medium">
          <span>
            Akun kamu belum ditetapkan ke <strong>Unit Kerja</strong>. Hubungi
            Admin untuk menetapkan unit pada menu{" "}
            <strong>Manajemen Pengguna</strong>.
          </span>
        </div>
      )}

      {selectedPeriod && !isPeriodOpen && (
        <div className="flex items-center gap-2 rounded-[12px] border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
          <Lock aria-hidden="true" className="size-4 shrink-0" />
          <span>
            Periode <strong className="text-foreground">{selectedPeriod.label}</strong>{" "}
            berstatus{" "}
            <strong className="font-mono text-foreground">
              {selectedPeriod.status}
            </strong>
            . Unit tidak dapat mengubah isian KPI pada periode ini.
          </span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs"
        >
          <span>{loadError}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchEntries(selectedPeriodId, selectedUnitId)}
            disabled={loading}
          >
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Main KPI Entry Table Card */}
      <div className="pulse-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, metrik, layanan, atau target..."
              className="h-10 rounded-[10px] pl-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ClipboardCheck
              aria-hidden="true"
              className="size-4 text-[var(--pulse-red-text)]"
            />
            <span>
              {loading
                ? "Memuat data isian..."
                : `Menampilkan ${filteredDefinitions.length} dari ${unitDefinitions.length} KPI aktif`}
            </span>
          </div>
        </div>

        {filteredDefinitions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <ClipboardCheck
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <p className="text-sm font-semibold text-foreground">
              {unitDefinitions.length === 0
                ? "Belum ada Master KPI aktif untuk unit ini"
                : "Tidak ada KPI yang cocok dengan pencarian"}
            </p>
            <p className="text-xs text-muted-foreground">
              {unitDefinitions.length === 0
                ? "Tambahkan definisi KPI untuk unit ini di menu Master KPI."
                : "Coba ubah kata kunci pencarian atau pilih unit lain."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Kode
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Metrik & Target
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Bobot
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Aktual
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Skor
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Capaian
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Status
                  </TableHead>
                  <TableHead className="w-16 px-4 py-3.5 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {defPagination.items.map((def) => {
                  const entry = entryByDefId.get(def.id);
                  const achMeta = entry
                    ? achievementMeta(entry.achievementStatus)
                    : null;
                  const verMeta = verificationMeta(entry);

                  return (
                    <TableRow key={def.id}>
                      <TableCell className="px-4 py-4 pl-5 align-top whitespace-nowrap">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {def.code}
                        </span>
                      </TableCell>

                      <TableCell className="min-w-[260px] max-w-[360px] px-4 py-4 align-top whitespace-normal">
                        <div className="flex flex-col gap-1">
                          <span className="text-[13px] leading-snug font-semibold text-foreground">
                            {def.metric}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Target:{" "}
                            <span className="font-medium text-foreground/90">
                              {def.target}
                            </span>
                            {def.service ? ` · ${def.service}` : ""}
                          </span>
                          {entry?.reviewNote && (
                            <span className="mt-0.5 text-xs text-destructive">
                              Catatan Admin: {entry.reviewNote}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="px-4 py-4 text-right align-top whitespace-nowrap">
                        <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                          {def.weight}
                        </span>
                      </TableCell>

                      <TableCell className="px-4 py-4 align-top whitespace-nowrap">
                        {entry?.actualValue ? (
                          <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                            {entry.actualValue}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-muted-foreground">
                            -
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="px-4 py-4 text-right align-top whitespace-nowrap">
                        <span className="font-mono text-sm font-bold text-foreground tabular-nums">
                          {entry ? entry.score.toFixed(2) : "-"}
                        </span>
                      </TableCell>

                      <TableCell className="px-4 py-4 align-top whitespace-nowrap">
                        {achMeta ? (
                          <span
                            className={`${achMeta.chipClass} inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                          >
                            {achMeta.label}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Belum diisi
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="px-4 py-4 align-top whitespace-nowrap">
                        <span
                          className={`${verMeta.chipClass} inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                        >
                          {verMeta.label}
                        </span>
                      </TableCell>

                      <TableCell className="px-4 py-4 pr-5 text-right align-top whitespace-nowrap">
                        {(canCreateOrUpdate && isPeriodOpen) ||
                        (canCheck && entry && !isPeriodClosed) ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Aksi KPI ${def.code}`}
                                />
                              }
                            >
                              <MoreHorizontal
                                aria-hidden="true"
                                className="size-4"
                              />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              {canCreateOrUpdate && isPeriodOpen && (
                                <DropdownMenuItem
                                  onClick={() => openEntryDialog(def)}
                                >
                                  <Edit3 aria-hidden="true" />
                                  {entry ? "Edit Realisasi" : "Isi Realisasi"}
                                </DropdownMenuItem>
                              )}
                              {canCreateOrUpdate &&
                                isPeriodOpen &&
                                canCheck &&
                                entry &&
                                !isPeriodClosed && <DropdownMenuSeparator />}
                              {canCheck && entry && !isPeriodClosed && (
                                <DropdownMenuItem
                                  onClick={() => openCheckDialog(entry)}
                                >
                                  <CheckCircle2 aria-hidden="true" />
                                  Verifikasi Admin
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <span className="font-mono text-xs text-muted-foreground">
                            -
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {filteredDefinitions.length > 0 && (
          <TablePagination
            page={defPagination.page}
            pageSize={defPagination.pageSize}
            total={defPagination.total}
            totalPages={defPagination.totalPages}
            itemLabel="KPI"
            onPageChange={defPagination.setPage}
            onPageSizeChange={defPagination.setPageSize}
          />
        )}
      </div>

      {/* Input / Edit KPI Entry Dialog */}
      <Dialog open={entryDialogOpen} onOpenChange={setEntryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Input KPI: {activeDef?.code} ({selectedPeriod?.label})
            </DialogTitle>
            <DialogDescription>
              {activeDef?.metric} · Target:{" "}
              <span className="font-mono">{activeDef?.target}</span> · Bobot:{" "}
              <span className="font-mono">{activeDef?.weight} poin</span>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEntry} className="space-y-4">
            {activeDef?.scoringScheme ? (
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-mono text-foreground">
                    Master Scoring: {activeDef.scoringScheme.code}
                  </strong>
                  {liveScoringEval?.matched && liveScoringEval.tier && (
                    <span className="pulse-chip-good rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold">
                      Cocok: {liveScoringEval.tier.label} (
                      {Math.round(liveScoringEval.scoreRatio * 100)}%)
                    </span>
                  )}
                </div>
                <p className="mt-1 text-muted-foreground">
                  {summarizeScoringScheme(activeDef.scoringScheme)}
                </p>
              </div>
            ) : activeDef?.scoringCriteria ? (
              <div className="rounded-md bg-muted p-2.5 text-xs text-muted-foreground">
                <strong>Kriteria Penilaian:</strong> {activeDef.scoringCriteria}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="entry-actual">Actual Value</Label>
                {activeDef?.scoringScheme?.valueType === "COMPLIANCE" ? (
                  <Select
                    value={actualValue || "__empty__"}
                    onValueChange={(v) =>
                      handleActualValueChange(
                        !v || v === "__empty__" ? "" : v
                      )
                    }
                  >
                    <SelectTrigger id="entry-actual" className="w-full">
                      <SelectValue>
                        {activeDef.scoringScheme.tiers.find(
                          (t) => (t.matchText || t.label) === actualValue
                        )?.label || "Pilih hasil compliance..."}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__empty__">
                        Pilih hasil compliance...
                      </SelectItem>
                      {activeDef.scoringScheme.tiers.map((tier, idx) => {
                        const val = tier.matchText || tier.label;
                        return (
                          <SelectItem key={tier.id ?? idx} value={val}>
                            {tier.label} ({Math.round(tier.scoreRatio * 100)}%)
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="entry-actual"
                    value={actualValue}
                    onChange={(e) => handleActualValueChange(e.target.value)}
                    placeholder={
                      activeDef?.scoringScheme?.tiers[0]
                        ? `Mis. ${formatTierCondition(activeDef.scoringScheme.tiers[0], activeDef.scoringScheme.unitLabel)}`
                        : "Mis. 99.4% atau 0 incident"
                    }
                  />
                )}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="entry-score">
                  Score{" "}
                  {activeDef?.scoringScheme ? "(Otomatis / bisa diedit)" : ""}
                </Label>
                <Input
                  id="entry-score"
                  type="number"
                  step="0.01"
                  min={0}
                  max={1000}
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  required
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="entry-achievement">Achievement Status</Label>
                <Select
                  value={achievementStatus}
                  onValueChange={(v) =>
                    setAchievementStatus(
                      (v as
                        | "ACHIEVED"
                        | "NOT_ACHIEVED"
                        | "ON_PROGRESS"
                        | "NA") || "ON_PROGRESS"
                    )
                  }
                >
                  <SelectTrigger id="entry-achievement" className="w-full">
                    <SelectValue>{achievementStatus}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACHIEVED">ACHIEVED</SelectItem>
                    <SelectItem value="ON_PROGRESS">ON_PROGRESS</SelectItem>
                    <SelectItem value="NOT_ACHIEVED">NOT_ACHIEVED</SelectItem>
                    <SelectItem value="NA">NA</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="entry-status">Status Pengisian</Label>
                <Select
                  value={entryStatus}
                  onValueChange={(v) =>
                    setEntryStatus((v as "DRAFT" | "SUBMITTED") || "SUBMITTED")
                  }
                >
                  <SelectTrigger id="entry-status" className="w-full">
                    <SelectValue>
                      {entryStatus === "SUBMITTED"
                        ? "SUBMITTED (Siap Dicek)"
                        : "DRAFT"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SUBMITTED">
                      SUBMITTED (Siap Dicek)
                    </SelectItem>
                    <SelectItem value="DRAFT">DRAFT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="entry-remark">Remark / Keterangan</Label>
              <textarea
                id="entry-remark"
                rows={3}
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="Catatan pendukung atau link bukti (opsional)"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEntryDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Realisasi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Admin Check / Revision Dialog */}
      <Dialog open={checkDialogOpen} onOpenChange={setCheckDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Verifikasi Isian KPI (Admin)</DialogTitle>
            <DialogDescription>
              Actual:{" "}
              <span className="font-mono">
                {checkingEntry?.actualValue ?? "-"}
              </span>{" "}
              · Score:{" "}
              <span className="font-mono">{checkingEntry?.score ?? 0}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="review-note">Catatan Verifikasi / Revisi</Label>
              <textarea
                id="review-note"
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Isi catatan jika meminta revisi atau catatan persetujuan"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="destructive"
                disabled={checking}
                onClick={() => void handleCheckDecision(false)}
              >
                <RotateCcw className="size-4" />
                Minta Revisi
              </Button>
              <Button
                type="button"
                disabled={checking}
                onClick={() => void handleCheckDecision(true)}
              >
                <CheckCircle2 className="size-4" />
                Tandai Checked
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
