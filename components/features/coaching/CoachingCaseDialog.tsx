"use client";

import * as React from "react";
import { Check, Loader2, Sparkles, Undo2 } from "lucide-react";
import type { CoachingCaseDto } from "@/app/api/coaching/payload/coaching.payload";
import type { PersonnelDto } from "@/app/api/personnel/payload/personnel.payload";
import { Button } from "@/components/ui/button";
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
import { toast } from "@/components/ui/toast";
import {
  COACHING_CATEGORIES,
  COACHING_ERROR_CODES,
  COACHING_SOURCES,
  COACHING_TYPES,
  addMonthsIso,
  allowedCoachingTypesForRole,
  approverLevelForType,
  computeEscalationHint,
  inferErrorCodeFromMetric,
  needsApprovalForType,
  todayIsoDate,
  type CoachingRoleLevel,
} from "@/lib/coaching/rules";

export type CoachingFormMode =
  | "create"
  | "nc"
  | "validate"
  | "approve"
  | "commit"
  | "view";

export interface CoachingFormContext {
  mode: CoachingFormMode;
  existingCase?: CoachingCaseDto | null;
  presetPersonnelId?: number;
  presetKpiDefinitionId?: number;
  presetPeriodId?: number;
}

interface CoachingCaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: CoachingFormContext | null;
  actorRole: CoachingRoleLevel;
  actorName: string;
  actorNik: string | null;
  personnel: PersonnelDto[];
  kpis: Array<{
    id: number;
    code: string;
    metric: string;
    target: string;
    unitId: number;
    unitName: string;
    unitLevel: string;
  }>;
  periods: Array<{ id: number; year: number; month: number; label: string }>;
  onSaved: () => Promise<void>;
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

export function CoachingCaseDialog({
  open,
  onOpenChange,
  context,
  actorRole,
  actorName,
  actorNik,
  personnel,
  kpis,
  periods,
  onSaved,
}: CoachingCaseDialogProps) {
  const mode = context?.mode ?? "view";
  const existing = context?.existingCase ?? null;
  const readOnly = mode === "view" || mode === "approve" || mode === "commit";
  const isNcLite = mode === "nc";

  const [personnelId, setPersonnelId] = React.useState<string>("");
  const [source, setSource] = React.useState<string>("Team Leader");
  const [eventDate, setEventDate] = React.useState<string>(todayIsoDate());
  const [type, setType] = React.useState<string>("Coaching");
  const [category, setCategory] = React.useState<string>(COACHING_CATEGORIES[0]);
  const [errorCode, setErrorCode] = React.useState<string>("401");
  const [kpiDefinitionId, setKpiDefinitionId] = React.useState<string>("__none__");
  const [periodId, setPeriodId] = React.useState<string>(
    periods[periods.length - 1] ? String(periods[periods.length - 1]!.id) : "__none__"
  );
  const [narrative, setNarrative] = React.useState<string>("");
  const [recommendation, setRecommendation] = React.useState<string>("");
  const [targetDate, setTargetDate] = React.useState<string>(
    addMonthsIso(todayIsoDate(), 1)
  );
  const [commitment, setCommitment] = React.useState<string>("");
  const [reconOpen, setReconOpen] = React.useState(false);
  const [reconNote, setReconNote] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [syncedKey, setSyncedKey] = React.useState("");
  const syncKey = open && context
    ? `${context.mode}-${context.existingCase?.id ?? "new"}-${context.presetPersonnelId ?? ""}-${context.presetKpiDefinitionId ?? ""}`
    : "";

  if (syncKey !== syncedKey) {
    setSyncedKey(syncKey);
    if (open && context) {
      setReconOpen(false);
      setReconNote("");
      setFormError(null);
      if (existing) {
        setPersonnelId(String(existing.personnelId));
        setSource(existing.source);
        setEventDate(existing.eventDate);
        setType(existing.type);
        setCategory(existing.category);
        setErrorCode(existing.errorCode);
        setKpiDefinitionId(
          existing.kpiDefinitionId ? String(existing.kpiDefinitionId) : "__none__"
        );
        setPeriodId(
          existing.periodId
            ? String(existing.periodId)
            : periods[periods.length - 1]
              ? String(periods[periods.length - 1]!.id)
              : "__none__"
        );
        setNarrative(existing.narrative);
        setRecommendation(existing.recommendation ?? "");
        setTargetDate(existing.targetDate ?? addMonthsIso(todayIsoDate(), 1));
        setCommitment(existing.commitment ?? "");
      } else {
        const defaultPerson =
          context.presetPersonnelId ??
          personnel.find((p) => p.isActive && p.nik !== actorNik)?.id ??
          personnel[0]?.id;
        setPersonnelId(defaultPerson ? String(defaultPerson) : "");
        setSource(
          context.mode === "nc" ? "Quality Assurance (QC)" : "Team Leader"
        );
        setEventDate(todayIsoDate());
        setType("Coaching");
        setCategory(
          context.presetKpiDefinitionId
            ? "KPI Not Achieved"
            : COACHING_CATEGORIES[0]
        );
        const presetKpi = context.presetKpiDefinitionId
          ? kpis.find((k) => k.id === context.presetKpiDefinitionId)
          : undefined;
        setErrorCode(
          presetKpi ? inferErrorCodeFromMetric(presetKpi.metric) : "401"
        );
        setKpiDefinitionId(
          context.presetKpiDefinitionId
            ? String(context.presetKpiDefinitionId)
            : "__none__"
        );
        setPeriodId(
          context.presetPeriodId
            ? String(context.presetPeriodId)
            : periods[periods.length - 1]
              ? String(periods[periods.length - 1]!.id)
              : "__none__"
        );
        setNarrative("");
        setRecommendation("");
        setTargetDate(addMonthsIso(todayIsoDate(), 1));
        setCommitment("");
      }
    }
  }

  const pickablePersonnel = React.useMemo(
    () =>
      personnel.filter(
        (p) => p.isActive && (mode === "nc" || !actorNik || p.nik !== actorNik)
      ),
    [personnel, mode, actorNik]
  );

  const selectedPerson =
    personnel.find((p) => String(p.id) === personnelId) ?? null;
  const selectedKpi =
    kpiDefinitionId !== "__none__"
      ? kpis.find((k) => String(k.id) === kpiDefinitionId) ?? null
      : null;
  const selectedPeriod =
    periodId !== "__none__"
      ? periods.find((p) => String(p.id) === periodId) ?? null
      : null;

  const allowedTypes = React.useMemo(() => {
    if (readOnly) return [...COACHING_TYPES];
    const list = allowedCoachingTypesForRole(actorRole);
    return list.length > 0 ? [...list] : [COACHING_TYPES[0]];
  }, [actorRole, readOnly]);

  const requiresApproval = !readOnly && !isNcLite && needsApprovalForType(actorRole, type);
  const approverText =
    approverLevelForType(type) === "ADMIN"
      ? "Admin / Super Admin"
      : "Admin / Super Admin";

  function handleAutoFillFromKpi() {
    if (!selectedKpi) return;
    const pLabel = selectedPeriod?.label ?? "periode berjalan";
    const personName = selectedPerson?.name ?? existing?.personnel.name ?? "personel";
    setNarrative(
      `[KPI ${selectedKpi.code}] ${selectedKpi.metric} (${pLabel}). Pencapaian belum memenuhi target SLA (${selectedKpi.target}). Kontribusi ${personName} pada unit ${selectedKpi.unitName} perlu ditindaklanjuti melalui pembinaan terarah.`
    );
    if (!isNcLite) {
      setRecommendation(
        `1. Review prosedur kerja & SOP terkait ${selectedKpi.metric}.\n2. Lakukan pemantauan harian terhadap pemenuhan target ${selectedKpi.target}.\n3. Evaluasi hasil perbaikan pada periode berikutnya.`
      );
    }
    setCategory("KPI Not Achieved");
    setErrorCode(inferErrorCodeFromMetric(selectedKpi.metric));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (mode === "commit") {
      if (!commitment.trim()) {
        setFormError("Komitmen perbaikan wajib diisi.");
        return;
      }
    } else if (mode !== "approve") {
      if (!existing && !personnelId) {
        setFormError("Pilih anggota / personel terlebih dahulu.");
        return;
      }
      if (!eventDate) {
        setFormError("Tanggal kejadian wajib diisi.");
        return;
      }
      if (!narrative.trim()) {
        setFormError("Uraian kejadian wajib diisi.");
        return;
      }
      if (
        !isNcLite &&
        (mode === "create" || mode === "validate") &&
        !recommendation.trim()
      ) {
        setFormError("Rekomendasi perbaikan wajib diisi.");
        return;
      }
    }

    setSubmitting(true);
    try {
      let url = "/api/coaching/cases";
      let body: Record<string, unknown> = {};

      if (mode === "commit" && existing) {
        url = `/api/coaching/cases/${existing.id}/commit`;
        body = { commitment: commitment.trim() };
      } else if (mode === "approve" && existing) {
        url = `/api/coaching/cases/${existing.id}/approve`;
        body = {};
      } else if (mode === "validate" && existing) {
        url = `/api/coaching/cases/${existing.id}/validate`;
        body = {
          kpiDefinitionId:
            kpiDefinitionId !== "__none__" ? Number(kpiDefinitionId) : null,
          periodId:
            kpiDefinitionId !== "__none__" && periodId !== "__none__"
              ? Number(periodId)
              : null,
          eventDate,
          type,
          category,
          errorCode,
          narrative: narrative.trim(),
          recommendation: recommendation.trim(),
          targetDate: targetDate || null,
        };
      } else {
        if (!personnelId) {
          throw new Error("Pilih anggota / personel terlebih dahulu.");
        }
        body = {
          mode: mode === "nc" ? "NC" : "INTERNAL",
          personnelId: Number(personnelId),
          kpiDefinitionId:
            kpiDefinitionId !== "__none__" ? Number(kpiDefinitionId) : null,
          periodId:
            kpiDefinitionId !== "__none__" && periodId !== "__none__"
              ? Number(periodId)
              : null,
          source,
          eventDate,
          type,
          category,
          errorCode,
          narrative: narrative.trim(),
          recommendation: isNcLite ? null : recommendation.trim(),
          targetDate: isNcLite ? null : targetDate || null,
        };
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal menyimpan pembinaan.");
      }

      toast.add({
        title: json.message || "Pembinaan SDM tersimpan",
        type: "success",
      });
      onOpenChange(false);
      await onSaved();
    } catch (error) {
      toast.add({
        title: "Gagal memproses pembinaan",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReconSubmit() {
    if (!existing || !reconNote.trim()) {
      toast.add({
        title: "Alasan Recon wajib diisi",
        type: "error",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/coaching/cases/${existing.id}/recon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reconNote: reconNote.trim() }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal mengembalikan kasus.");
      }
      toast.add({
        title: "Kasus dikembalikan (Recon)",
        type: "info",
      });
      onOpenChange(false);
      await onSaved();
    } catch (error) {
      toast.add({
        title: "Gagal Recon",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const titleByMode: Record<CoachingFormMode, string> = {
    create: "Form Pembinaan SDM",
    nc: "Input Temuan Eksternal (NC)",
    validate: "Validasi Temuan Eksternal (NC)",
    approve: "Persetujuan Pembinaan",
    commit: "Isi Komitmen Perbaikan",
    view: "Detail Pembinaan SDM",
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {titleByMode[mode]}
            {existing ? ` (${existing.code})` : ""}
          </DialogTitle>
          <DialogDescription>
            Format pembinaan BOLEN: Profile, Sumber, Detail Pembinaan, KPI
            Terkait, Rekomendasi, dan Komitmen Perbaikan.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
            >
              {formError}
            </div>
          )}

          {/* Section 1: Profile Personel */}
          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <h4 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              1. Profil Anggota
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid min-w-0 gap-1.5">
                <Label>Nama Anggota *</Label>
                {existing ? (
                  <Input
                    value={`${existing.personnel.name} (${existing.personnel.unitName})`}
                    className="h-10 rounded-[10px]"
                    disabled
                  />
                ) : (
                  <Select
                    value={personnelId}
                    onValueChange={(v) => {
                      if (v) setPersonnelId(v);
                    }}
                  >
                    <SelectTrigger className="h-10 w-full rounded-[10px]">
                      <SelectValue>
                        {selectedPerson
                          ? `${selectedPerson.name} · ${selectedPerson.unit?.name ?? "-"}`
                          : "Pilih anggota..."}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {pickablePersonnel.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.name} ({p.nik}) · {p.unit?.name ?? "-"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="grid min-w-0 gap-1.5">
                <Label>NIK</Label>
                <Input
                  value={existing?.personnel.nik ?? selectedPerson?.nik ?? "-"}
                  className="h-10 rounded-[10px] font-mono"
                  disabled
                />
              </div>
            </div>

            {selectedPerson && !existing && (
              <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted-foreground">
                    Status sanksi aktif:{" "}
                    <strong className="text-foreground">
                      {selectedPerson.activeSanctions.length > 0
                        ? selectedPerson.activeSanctions.join(", ")
                        : "Tidak ada"}
                    </strong>
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  <strong className="text-foreground">Saran eskalasi:</strong>{" "}
                  {computeEscalationHint(
                    selectedPerson.activeTypes.map((t) => ({ type: t }))
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Section 2: Created & Source */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1.5">
              <Label>Dibuat Oleh</Label>
              <Input
                value={existing?.createdByName ?? actorName}
                className="h-10 rounded-[10px]"
                disabled
              />
            </div>
            <div className="grid min-w-0 gap-1.5">
              <Label>Sumber Temuan</Label>
              <Select
                value={source}
                onValueChange={(v) => {
                  if (v) setSource(v);
                }}
                disabled={readOnly || mode === "validate"}
              >
                <SelectTrigger className="h-10 w-full rounded-[10px]">
                  <SelectValue>{source}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {COACHING_SOURCES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Section 3: Pembinaan */}
          <div className="space-y-3.5 rounded-xl border border-border bg-muted/20 p-4">
            <h4 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              2. Detail Pembinaan &amp; KPI Terkait
            </h4>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid min-w-0 gap-1.5">
                <Label htmlFor="c-event-date">Tanggal Kejadian *</Label>
                <Input
                  id="c-event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  disabled={readOnly}
                  className="h-10 rounded-[10px]"
                />
              </div>

              {!isNcLite ? (
                <div className="grid min-w-0 gap-1.5">
                  <Label>Jenis Pembinaan *</Label>
                  <Select
                    value={type}
                    onValueChange={(v) => {
                      if (v) setType(v);
                    }}
                    disabled={readOnly}
                  >
                    <SelectTrigger className="h-10 w-full rounded-[10px]">
                      <SelectValue>
                        {COACHING_TYPES.find((t) => t.key === type)?.label ??
                          type}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {allowedTypes.map((t) => (
                        <SelectItem key={t.key} value={t.key}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="grid min-w-0 gap-1.5">
                  <Label>Kategori *</Label>
                  <Select
                    value={category}
                    onValueChange={(v) => {
                      if (v) setCategory(v);
                    }}
                    disabled={readOnly}
                  >
                    <SelectTrigger className="h-10 w-full rounded-[10px]">
                      <SelectValue>{category}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {COACHING_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {!isNcLite && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid min-w-0 gap-1.5">
                  <Label>Kategori *</Label>
                  <Select
                    value={category}
                    onValueChange={(v) => {
                      if (v) setCategory(v);
                    }}
                    disabled={readOnly}
                  >
                    <SelectTrigger className="h-10 w-full rounded-[10px]">
                      <SelectValue>{category}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {COACHING_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid min-w-0 gap-1.5">
                  <Label>Status Sanksi</Label>
                  <Input
                    value={existing?.sanctionLabel ?? "Otomatis saat terbit"}
                    className="h-10 rounded-[10px] font-mono text-xs"
                    disabled
                  />
                </div>
              </div>
            )}

            {requiresApproval && (
              <div className="pulse-chip-warn rounded-lg px-3 py-2 text-xs font-medium">
                Usulan pembinaan <strong>{type}</strong> dari Leader akan masuk
                antrean persetujuan <strong>{approverText}</strong> sebelum
                sanksi diterbitkan &amp; masuk tahap komitmen.
              </div>
            )}

            <div className="grid min-w-0 gap-1.5">
              <Label>Kode &amp; Deskripsi Kesalahan *</Label>
              <Select
                value={errorCode}
                onValueChange={(v) => {
                  if (v) setErrorCode(v);
                }}
                disabled={readOnly}
              >
                <SelectTrigger className="h-10 w-full rounded-[10px]">
                  <SelectValue>
                    {(() => {
                      const found = COACHING_ERROR_CODES.find(
                        (c) => c.code === errorCode
                      );
                      return found ? `${found.code} - ${found.label}` : errorCode;
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {COACHING_ERROR_CODES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.code} - {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* KPI Link + Periode KPI cleanly separated so nothing overflows */}
            <div className="grid min-w-0 gap-1.5">
              <Label>KPI Terkait (Opsional)</Label>
              <Select
                value={kpiDefinitionId}
                onValueChange={(v) => setKpiDefinitionId(v ?? "__none__")}
                disabled={readOnly}
              >
                <SelectTrigger className="h-10 w-full rounded-[10px]">
                  <SelectValue>
                    {selectedKpi
                      ? `${selectedKpi.code} · ${selectedKpi.metric}`
                      : "Tidak terkait KPI (ROG / prosedur)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">
                    Tidak terkait KPI (ROG / prosedur)
                  </SelectItem>
                  {kpis.map((k) => (
                    <SelectItem key={k.id} value={String(k.id)}>
                      {k.code} · {k.unitName} · {k.metric}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(() => {
              const years = Array.from(
                new Set(periods.map((p) => p.year))
              ).sort((a, b) => b - a);
              const activeYear =
                selectedPeriod?.year ?? years[0] ?? new Date().getFullYear();
              const yearPeriods = periods
                .filter((p) => p.year === activeYear)
                .sort((a, b) => a.month - b.month);
              const periodDisabled = readOnly || kpiDefinitionId === "__none__";

              return (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid min-w-0 gap-1.5">
                    <Label>Periode KPI (Tahun &amp; Bulan)</Label>
                    <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-2">
                      <Select
                        value={String(activeYear)}
                        onValueChange={(yrStr) => {
                          if (!yrStr) return;
                          const nextYr = Number(yrStr);
                          const nextList = periods
                            .filter((p) => p.year === nextYr)
                            .sort((a, b) => a.month - b.month);
                          const matched =
                            nextList.find(
                              (p) => p.month === selectedPeriod?.month
                            ) ?? nextList[0];
                          if (matched) setPeriodId(String(matched.id));
                        }}
                        disabled={periodDisabled}
                      >
                        <SelectTrigger className="h-10 w-full rounded-[10px] font-mono">
                          <SelectValue>{activeYear}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {years.map((yr) => (
                            <SelectItem key={yr} value={String(yr)}>
                              {yr}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select
                        value={periodId}
                        onValueChange={(v) => setPeriodId(v ?? "__none__")}
                        disabled={periodDisabled}
                      >
                        <SelectTrigger className="h-10 w-full rounded-[10px]">
                          <SelectValue>
                            {selectedPeriod
                              ? (MONTH_NAMES_ID[selectedPeriod.month - 1] ??
                                selectedPeriod.label)
                              : "Bulan"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {yearPeriods.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                              {MONTH_NAMES_ID[p.month - 1] ?? p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {!isNcLite && (
                    <div className="grid min-w-0 gap-1.5">
                      <Label htmlFor="c-target-date">
                        Target Tanggal Perbaikan
                      </Label>
                      <Input
                        id="c-target-date"
                        type="date"
                        value={targetDate}
                        onChange={(e) => setTargetDate(e.target.value)}
                        disabled={readOnly}
                        className="h-10 rounded-[10px]"
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            {selectedKpi && !readOnly && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Target SLA:{" "}
                  <strong className="font-mono text-foreground">
                    {selectedKpi.target}
                  </strong>
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={handleAutoFillFromKpi}
                >
                  <Sparkles aria-hidden="true" className="size-3.5" />
                  Isi Uraian &amp; Rekomendasi dari KPI
                </Button>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor="c-narrative">Uraian Kejadian *</Label>
              <textarea
                id="c-narrative"
                rows={3}
                value={narrative}
                onChange={(e) => {
                  setNarrative(e.target.value);
                  if (formError) setFormError(null);
                }}
                disabled={readOnly}
                placeholder="Jelaskan kronologi kejadian atau temuan gap KPI..."
                className="w-full rounded-[10px] border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary disabled:opacity-60"
              />
            </div>

            {!isNcLite && (
              <div className="grid gap-1.5">
                <Label htmlFor="c-reco">Rekomendasi Perbaikan *</Label>
                <textarea
                  id="c-reco"
                  rows={3}
                  value={recommendation}
                  onChange={(e) => {
                    setRecommendation(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  disabled={readOnly}
                  placeholder="Langkah perbaikan yang harus dilakukan anggota..."
                  className="w-full rounded-[10px] border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary disabled:opacity-60"
                />
              </div>
            )}
          </div>

          {/* Commitment section */}
          {(mode === "commit" || existing?.commitment) && (
            <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
              <Label htmlFor="c-commitment">Komitmen Perbaikan *</Label>
              <textarea
                id="c-commitment"
                rows={3}
                value={commitment}
                onChange={(e) => {
                  setCommitment(e.target.value);
                  if (formError) setFormError(null);
                }}
                disabled={mode !== "commit"}
                placeholder="Tuliskan komitmen perbaikan yang disepakati..."
                className="w-full rounded-[10px] border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary disabled:opacity-60"
              />
              {existing?.commitmentOnBehalf && existing.commitmentByName && (
                <p className="text-xs text-muted-foreground">
                  Diisi mewakili (sesi tatap muka) oleh {existing.commitmentByName}.
                </p>
              )}
            </div>
          )}

          {existing?.reconNote && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              <strong>Alasan Recon:</strong> {existing.reconNote}
            </div>
          )}

          {reconOpen && (
            <div className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3.5">
              <Label htmlFor="c-recon-note">Alasan Pengembalian (Recon) *</Label>
              <Input
                id="c-recon-note"
                value={reconNote}
                onChange={(e) => setReconNote(e.target.value)}
                placeholder="Jelaskan alasan pengembalian / penolakan..."
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setReconOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={handleReconSubmit}
                  disabled={submitting}
                >
                  Konfirmasi Recon
                </Button>
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
            <div>
              {(mode === "validate" || mode === "approve") && !reconOpen && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setReconOpen(true)}
                  disabled={submitting}
                >
                  <Undo2 aria-hidden="true" className="size-4" />
                  {mode === "approve" ? "Tolak (Recon)" : "Kembalikan (Recon)"}
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
                className="h-10 rounded-[10px] px-4"
              >
                Tutup
              </Button>
              {mode !== "view" && (
                <Button
                  type="submit"
                  disabled={submitting}
                  className="pulse-btn-primary h-10 rounded-[10px] border-0 px-4"
                >
                  {submitting ? (
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  ) : mode === "approve" ? (
                    <Check aria-hidden="true" className="size-4" />
                  ) : null}
                  {mode === "approve"
                    ? "Setujui Pembinaan"
                    : mode === "commit"
                      ? "Simpan Komitmen"
                      : mode === "nc"
                        ? "Kirim Temuan NC"
                        : requiresApproval
                          ? "Ajukan untuk Persetujuan"
                          : "Simpan Pembinaan"}
                </Button>
              )}
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
