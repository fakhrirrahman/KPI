"use client";

import * as React from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Lock,
  MoreHorizontal,
  RotateCcw,
} from "lucide-react";
import type { KpiDefinitionDto } from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
import type { KpiEntryDto } from "@/app/api/kpi-entries/payload/kpi-entry.payload";
import type { PeriodDto } from "@/app/api/periods/payload/period.payload";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  summarizeScoringScheme,
} from "@/lib/kpi/scoring";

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
  const [loading, setLoading] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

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

  async function fetchEntries(periodId: string, unitId: string) {
    if (!periodId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const qs = new URLSearchParams({ periodId });
      if (unitId) qs.set("unitId", unitId);

      const res = await fetch(`/api/kpi-entries?${qs.toString()}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: KpiEntryDto[];
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal memuat isian KPI.");
      }
      setEntries(json.data);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Gagal memuat isian KPI.";
      setLoadError(msg);
      toast.add({
        title: "Gagal memuat isian KPI",
        description: msg,
        type: "error",
      });
    } finally {
      setLoading(false);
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

  const defPagination = usePagination(unitDefinitions, 10);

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
      await fetchEntries(selectedPeriodId, selectedUnitId);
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
      await fetchEntries(selectedPeriodId, selectedUnitId);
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Input & Verifikasi KPI Bulanan
          </h1>
          <p className="text-sm text-muted-foreground">
            Isi realisasi bulanan sesuai unit kerja yang dipegang dan pantau
            status pengecekan Admin.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Select
            value={selectedPeriodId}
            onValueChange={(v) => {
              if (v) handlePeriodChange(v);
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue>
                {selectedPeriod?.label ?? "Pilih periode"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {periods.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.label}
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
            <SelectTrigger className="w-48">
              <SelectValue>
                {units.find((u) => String(u.id) === selectedUnitId)?.name ??
                  "Pilih unit"}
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

      {units.length === 0 && (
        <div className="pulse-chip-warn flex items-center gap-2 rounded-lg border border-amber-500/30 px-4 py-3 text-sm">
          <span>
            Akun kamu belum ditetapkan ke <strong>Unit Kerja</strong>. Hubungi
            Admin untuk menetapkan unit pada menu{" "}
            <strong>Manajemen Pengguna</strong>.
          </span>
        </div>
      )}

      {selectedPeriod && !isPeriodOpen && (
        <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" />
          <span>
            Periode <strong>{selectedPeriod.label}</strong> berstatus{" "}
            <strong className="font-mono">{selectedPeriod.status}</strong>.
            Unit tidak dapat mengubah isian KPI pada periode ini.
          </span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardCheck aria-hidden="true" className="size-4" />
            Daftar KPI Unit ({unitDefinitions.length})
          </CardTitle>
          <CardDescription>
            {loading
              ? "Memuat data isian..."
              : "Daftar indikator aktif untuk unit dan periode terpilih."}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Metric & Target</TableHead>
                  <TableHead className="text-right">Bobot</TableHead>
                  <TableHead>Actual Value</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead>Capaian</TableHead>
                  <TableHead>Status Cek</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unitDefinitions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Belum ada Master KPI aktif untuk unit yang dipilih.
                    </TableCell>
                  </TableRow>
                ) : (
                  defPagination.items.map((def) => {
                    const entry = entryByDefId.get(def.id);
                    return (
                      <TableRow key={def.id}>
                        <TableCell className="font-mono font-medium">
                          {def.code}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="font-medium">{def.metric}</div>
                          <div className="text-xs text-muted-foreground">
                            Target:{" "}
                            <span className="font-mono">{def.target}</span>
                          </div>
                          {entry?.reviewNote && (
                            <div className="mt-1 text-xs text-destructive">
                              Catatan Admin: {entry.reviewNote}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {def.weight}%
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {entry?.actualValue ?? (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold">
                          {entry ? entry.score.toFixed(2) : "-"}
                        </TableCell>
                        <TableCell>
                          {entry ? (
                            <Badge variant="outline" className="font-mono text-xs">
                              {entry.achievementStatus}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Belum diisi
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {!entry ? (
                            <Badge variant="secondary">EMPTY</Badge>
                          ) : entry.isChecked ? (
                            <Badge variant="default">CHECKED</Badge>
                          ) : entry.status === "REVISION" ? (
                            <Badge variant="destructive">REVISION</Badge>
                          ) : (
                            <Badge variant="secondary">{entry.status}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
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
                            <span className="text-xs text-muted-foreground">
                              -
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
          {unitDefinitions.length > 0 && (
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
        </CardContent>
      </Card>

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
              <span className="font-mono">{activeDef?.weight}%</span>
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
