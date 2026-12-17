"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  FlaskConical,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import type { KpiDefinitionDto } from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
import type { ScoringSchemeDto } from "@/app/api/scoring-schemes/payload/scoring-scheme.payload";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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
  PERIOD_MEASUREMENTS,
  formatTierCondition,
  roundScore,
  summarizeScoringScheme,
} from "@/lib/kpi/scoring";

interface KpiMasterWorkspaceProps {
  initialDefinitions: KpiDefinitionDto[];
  units: UnitDto[];
  scoringSchemes: ScoringSchemeDto[];
  isMockData?: boolean;
  canManage: boolean;
}

export function KpiMasterWorkspace({
  initialDefinitions,
  units,
  scoringSchemes,
  isMockData = false,
  canManage,
}: KpiMasterWorkspaceProps) {
  const [definitions, setDefinitions] =
    React.useState<KpiDefinitionDto[]>(initialDefinitions);
  const [mockMode, setMockMode] = React.useState(isMockData);
  const [filterUnitId, setFilterUnitId] = React.useState<string>("all");
  const [filterLevel, setFilterLevel] = React.useState<string>("all");
  const [filterSchemeId, setFilterSchemeId] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");

  // Create / Edit dialog
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<KpiDefinitionDto | null>(null);
  const [unitId, setUnitId] = React.useState(units[0] ? String(units[0].id) : "");
  const [scoringSchemeId, setScoringSchemeId] = React.useState<string>("none");
  const [code, setCode] = React.useState("");
  const [service, setService] = React.useState("");
  const [scope, setScope] = React.useState("");
  const [metric, setMetric] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [target, setTarget] = React.useState("");
  const [periodMeasurement, setPeriodMeasurement] = React.useState("Monthly");
  const [sourceData, setSourceData] = React.useState("");
  const [weight, setWeight] = React.useState("3");
  const [scoringCriteria, setScoringCriteria] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  // Bulk Import dialog (Excel paste TSV/CSV)
  const [importOpen, setImportOpen] = React.useState(false);
  const [importRaw, setImportRaw] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  const selectedScheme = React.useMemo(() => {
    if (scoringSchemeId === "none") return null;
    return scoringSchemes.find((s) => String(s.id) === scoringSchemeId) ?? null;
  }, [scoringSchemeId, scoringSchemes]);

  async function refreshDefinitions() {
    try {
      const res = await fetch("/api/kpi-definitions");
      const json = (await res.json()) as {
        ok: boolean;
        data?: KpiDefinitionDto[];
      };
      if (json.ok && json.data && json.data.length > 0) {
        setDefinitions(json.data);
        setMockMode(false);
      }
    } catch {
      // Keep local state on network failure
    }
  }

  function openCreate() {
    setEditing(null);
    setUnitId(
      filterUnitId !== "all"
        ? filterUnitId
        : units[0]
          ? String(units[0].id)
          : ""
    );
    setScoringSchemeId(
      scoringSchemes[0] ? String(scoringSchemes[0].id) : "none"
    );
    setCode("");
    setService("");
    setScope("");
    setMetric("");
    setDescription("");
    setTarget("");
    setPeriodMeasurement("Monthly");
    setSourceData("");
    setWeight("3");
    setScoringCriteria("");
    setSortOrder(String(definitions.length + 1));
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(def: KpiDefinitionDto) {
    setEditing(def);
    setUnitId(String(def.unitId));
    setScoringSchemeId(
      def.scoringSchemeId ? String(def.scoringSchemeId) : "none"
    );
    setCode(def.code);
    setService(def.service);
    setScope(def.scope);
    setMetric(def.metric);
    setDescription(def.description ?? "");
    setTarget(def.target);
    setPeriodMeasurement(def.periodMeasurement ?? "Monthly");
    setSourceData(def.sourceData ?? "");
    setWeight(String(def.weight));
    setScoringCriteria(def.scoringCriteria ?? "");
    setSortOrder(String(def.sortOrder));
    setIsActive(def.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const numericWeight = Number(weight);
    if (!Number.isFinite(numericWeight) || numericWeight < 0) {
      toast.add({
        title: "Bobot tidak valid",
        description: "Bobot harus berupa angka >= 0.",
        type: "error",
      });
      return;
    }

    const resolvedSchemeId =
      scoringSchemeId !== "none" ? Number(scoringSchemeId) : null;
    const matchedScheme = resolvedSchemeId
      ? (scoringSchemes.find((s) => s.id === resolvedSchemeId) ?? null)
      : null;

    const payload = {
      unitId: Number(unitId),
      scoringSchemeId: resolvedSchemeId,
      code: code.trim().toUpperCase(),
      service: service.trim(),
      scope: scope.trim(),
      metric: metric.trim(),
      description: description.trim() || null,
      target: target.trim(),
      periodMeasurement: periodMeasurement || null,
      sourceData: sourceData.trim() || null,
      weight: numericWeight,
      scoringCriteria:
        scoringCriteria.trim() ||
        (matchedScheme ? summarizeScoringScheme(matchedScheme) : null),
      sortOrder: Number(sortOrder) || 0,
      isActive,
    };

    function applyLocalMockSave() {
      const now = new Date().toISOString();
      const matchedUnit = units.find((u) => u.id === payload.unitId) ?? null;
      const schemeSummary = matchedScheme
        ? {
            id: matchedScheme.id,
            code: matchedScheme.code,
            name: matchedScheme.name,
            description: matchedScheme.description,
            valueType: matchedScheme.valueType,
            direction: matchedScheme.direction,
            unitLabel: matchedScheme.unitLabel,
            isActive: matchedScheme.isActive,
            tiers: matchedScheme.tiers,
          }
        : null;

      if (editing) {
        setDefinitions((prev) =>
          prev.map((item) =>
            item.id === editing.id
              ? {
                  ...item,
                  ...payload,
                  unit: matchedUnit
                    ? {
                        id: matchedUnit.id,
                        code: matchedUnit.code,
                        name: matchedUnit.name,
                        level: matchedUnit.level,
                        unitGroupId: matchedUnit.unitGroupId,
                      }
                    : null,
                  scoringScheme: schemeSummary,
                  updatedAt: now,
                }
              : item
          )
        );
      } else {
        const nextId = Math.max(0, ...definitions.map((d) => d.id)) + 1;
        setDefinitions((prev) => [
          ...prev,
          {
            id: nextId,
            ...payload,
            unit: matchedUnit
              ? {
                  id: matchedUnit.id,
                  code: matchedUnit.code,
                  name: matchedUnit.name,
                  level: matchedUnit.level,
                  unitGroupId: matchedUnit.unitGroupId,
                }
              : null,
            scoringScheme: schemeSummary,
            createdAt: now,
            updatedAt: now,
          },
        ]);
      }

      toast.add({
        title: editing
          ? "Master KPI diperbarui (Mode Presentasi)"
          : "Master KPI ditambahkan (Mode Presentasi)",
        type: "success",
      });
      setDialogOpen(false);
    }

    if (mockMode) {
      applyLocalMockSave();
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/kpi-definitions/${editing.id}`
        : "/api/kpi-definitions";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string } | string;
      };
      const errorMsg =
        typeof json.error === "string" ? json.error : json.error?.message;
      if (!res.ok || !json.ok) {
        toast.add({
          title: "Gagal menyimpan Master KPI",
          description: errorMsg ?? "Periksa kembali isian formulir.",
          type: "error",
        });
        return;
      }

      toast.add({
        title: editing ? "Master KPI diperbarui" : "Master KPI ditambahkan",
        type: "success",
      });
      setDialogOpen(false);
      await refreshDefinitions();
    } catch {
      applyLocalMockSave();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(def: KpiDefinitionDto) {
    if (
      !confirm(
        `Hapus Master KPI '${def.code}' (${def.metric})? Isian bulanan terkait juga akan terhapus.`
      )
    ) {
      return;
    }

    if (mockMode) {
      setDefinitions((prev) => prev.filter((item) => item.id !== def.id));
      toast.add({
        title: "Master KPI dihapus (Mode Presentasi)",
        type: "info",
      });
      return;
    }

    try {
      const res = await fetch(`/api/kpi-definitions/${def.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          error?: { message?: string } | string;
        } | null;
        const errorMsg =
          typeof json?.error === "string" ? json.error : json?.error?.message;
        toast.add({
          title: "Gagal menghapus Master KPI",
          description: errorMsg ?? "KPI tidak dapat dihapus.",
          type: "error",
        });
        return;
      }

      toast.add({ title: "Master KPI dihapus", type: "info" });
      await refreshDefinitions();
    } catch {
      toast.add({ title: "Terjadi kesalahan jaringan", type: "error" });
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    const lines = importRaw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.add({
        title: "Data import kosong",
        description: "Tempel baris data dari Excel/CSV terlebih dahulu.",
        type: "error",
      });
      return;
    }

    const items: Array<{
      unitCode: string;
      code: string;
      service: string;
      scope: string;
      metric: string;
      target: string;
      weight: number;
      scoringSchemeCode: string | null;
      periodMeasurement: string | null;
      sourceData: string | null;
      scoringCriteria: string | null;
      description: string | null;
      sortOrder: number;
      isActive: boolean;
    }> = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const cols = line.includes("\t")
        ? line.split("\t")
        : line.split(",").map((c) => c.trim());

      if (i === 0 && cols[0]?.toLowerCase() === "unitcode") {
        continue;
      }

      if (cols.length < 7) {
        toast.add({
          title: `Baris ${i + 1} kurang kolom`,
          description:
            "Minimal 7 kolom: unitCode, code, service, scope, metric, target, weight.",
          type: "error",
        });
        return;
      }

      const parsedWeight = Number(cols[6]?.replace("%", "").trim());
      if (!Number.isFinite(parsedWeight)) {
        toast.add({
          title: `Bobot tidak valid di baris ${i + 1}`,
          description: `Nilai '${cols[6]}' bukan angka.`,
          type: "error",
        });
        return;
      }

      items.push({
        unitCode: cols[0]!.trim(),
        code: cols[1]!.trim(),
        service: cols[2]!.trim(),
        scope: cols[3]!.trim(),
        metric: cols[4]!.trim(),
        target: cols[5]!.trim(),
        weight: parsedWeight,
        scoringSchemeCode: cols[7]?.trim() || null,
        periodMeasurement: cols[8]?.trim() || "Monthly",
        sourceData: cols[9]?.trim() || null,
        scoringCriteria: cols[10]?.trim() || null,
        description: cols[11]?.trim() || null,
        sortOrder: i,
        isActive: true,
      });
    }

    if (items.length === 0) {
      toast.add({ title: "Tidak ada baris KPI untuk diimport", type: "error" });
      return;
    }

    setImporting(true);
    try {
      const res = await fetch("/api/kpi-definitions/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { created: number; updated: number; total: number };
        error?: { message?: string } | string;
      };
      const errorMsg =
        typeof json.error === "string" ? json.error : json.error?.message;
      if (!res.ok || !json.ok) {
        toast.add({
          title: "Import gagal",
          description:
            errorMsg ?? "Periksa kode unit dan kode Master Scoring.",
          type: "error",
        });
        return;
      }

      toast.add({
        title: "Import Master KPI selesai",
        description: `${json.data?.created ?? 0} dibuat, ${json.data?.updated ?? 0} diperbarui.`,
        type: "success",
      });
      setImportRaw("");
      setImportOpen(false);
      await refreshDefinitions();
    } catch {
      toast.add({ title: "Terjadi kesalahan jaringan", type: "error" });
    } finally {
      setImporting(false);
    }
  }

  const filteredDefinitions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return definitions.filter((item) => {
      if (filterUnitId !== "all" && String(item.unitId) !== filterUnitId) {
        return false;
      }
      if (filterLevel !== "all" && item.unit?.level !== filterLevel) {
        return false;
      }
      if (filterSchemeId === "unassigned" && item.scoringSchemeId !== null) {
        return false;
      }
      if (
        filterSchemeId !== "all" &&
        filterSchemeId !== "unassigned" &&
        String(item.scoringSchemeId ?? "") !== filterSchemeId
      ) {
        return false;
      }
      if (q) {
        const hit =
          item.code.toLowerCase().includes(q) ||
          item.metric.toLowerCase().includes(q) ||
          item.service.toLowerCase().includes(q) ||
          item.scope.toLowerCase().includes(q) ||
          (item.sourceData ?? "").toLowerCase().includes(q) ||
          (item.scoringScheme?.code ?? "").toLowerCase().includes(q) ||
          (item.unit?.name ?? "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [definitions, filterUnitId, filterLevel, filterSchemeId, search]);

  const totalWeight = React.useMemo(
    () =>
      filteredDefinitions
        .filter((d) => d.isActive)
        .reduce((acc, d) => acc + d.weight, 0),
    [filteredDefinitions]
  );

  const linkedSchemeCount = React.useMemo(
    () => definitions.filter((d) => d.scoringSchemeId !== null).length,
    [definitions]
  );

  const coveredUnitCount = React.useMemo(
    () => new Set(definitions.map((d) => d.unitId)).size,
    [definitions]
  );

  const availableLevels = React.useMemo(() => {
    const set = new Set<string>(units.map((u) => u.level));
    return Array.from(set);
  }, [units]);

  const kpiPagination = usePagination(filteredDefinitions, 10);

  const previewWeight = Number.isFinite(Number(weight)) ? Number(weight) : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          {mockMode && (
            <span className="pulse-chip-warn inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
              <FlaskConical aria-hidden="true" className="size-3.5" />
              Data Mock (Sinkron Unit DB)
            </span>
          )}
          <span className="text-xs leading-relaxed text-muted-foreground">
            Setiap KPI terhubung ke Unit aktif dari menu Unit & Grup dan skema
            di Master Scoring untuk penilaian otomatis.
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/kpi/scoring" />}
            className="h-10 rounded-[10px] px-3.5 whitespace-nowrap"
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            <span>Master Scoring</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
          {canManage && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setImportOpen(true)}
                className="h-10 rounded-[10px] px-3.5 whitespace-nowrap"
              >
                <Upload aria-hidden="true" className="size-4" />
                <span>Import Excel/CSV</span>
              </Button>
              <Button
                type="button"
                onClick={openCreate}
                className="pulse-btn-primary h-10 rounded-[10px] border-0 px-4 whitespace-nowrap"
              >
                <Plus aria-hidden="true" className="size-4" />
                <span>Tambah KPI</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Total Master KPI
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {filteredDefinitions.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Dari total {definitions.length} KPI terdaftar
          </p>
        </div>

        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Total Bobot Aktif (Tampil)
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {roundScore(totalWeight)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Poin bobot sesuai filter aktif
          </p>
        </div>

        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Terhubung Master Scoring
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {linkedSchemeCount} / {definitions.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Siap hitung skor otomatis saat input
          </p>
        </div>

        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Unit Operasional Tercakup
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {coveredUnitCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Mencakup lini L1 dan L2
          </p>
        </div>
      </div>

      {/* Filter & Table Card */}
      <div className="pulse-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, metrik, service, sumber data..."
              aria-label="Cari Master KPI"
              className="h-10 pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              value={filterLevel}
              onValueChange={(v) => setFilterLevel(v ?? "all")}
            >
              <SelectTrigger className="h-10 w-36" aria-label="Filter level">
                <SelectValue>
                  {filterLevel === "all" ? "Semua Level" : filterLevel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Level</SelectItem>
                {(availableLevels.length > 0
                  ? availableLevels
                  : ["L1", "L2", "SUPPORTING"]
                ).map((lv) => (
                  <SelectItem key={lv} value={lv}>
                    {lv}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterUnitId}
              onValueChange={(v) => setFilterUnitId(v ?? "all")}
            >
              <SelectTrigger className="h-10 w-44" aria-label="Filter unit">
                <SelectValue>
                  {filterUnitId === "all"
                    ? "Semua Unit"
                    : (() => {
                        const u = units.find(
                          (item) => String(item.id) === filterUnitId
                        );
                        return u ? `${u.name} (${u.level})` : "Semua Unit";
                      })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Unit</SelectItem>
                {units.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.name} ({u.level})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterSchemeId}
              onValueChange={(v) => setFilterSchemeId(v ?? "all")}
            >
              <SelectTrigger
                className="h-10 w-48"
                aria-label="Filter Master Scoring"
              >
                <SelectValue>
                  {filterSchemeId === "all"
                    ? "Semua Master Scoring"
                    : filterSchemeId === "unassigned"
                      ? "Belum Terhubung"
                      : (scoringSchemes.find(
                          (s) => String(s.id) === filterSchemeId
                        )?.code ?? "Semua Master Scoring")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Master Scoring</SelectItem>
                <SelectItem value="unassigned">Belum Terhubung</SelectItem>
                {scoringSchemes.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.code} - {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {filteredDefinitions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <ListChecks
              aria-hidden="true"
              className="size-8 text-muted-foreground"
            />
            <p className="text-sm font-semibold text-foreground">
              Tidak ada Master KPI yang cocok
            </p>
            <p className="text-xs text-muted-foreground">
              Sesuaikan filter atau tambahkan definisi KPI baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Kode & Unit
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Metrik & Layanan
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Target & Sumber
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Master Scoring
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Bobot
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Status
                  </TableHead>
                  {canManage && (
                    <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Aksi
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {kpiPagination.items.map((def) => (
                  <TableRow key={def.id}>
                    <TableCell className="px-4 py-4 pl-5 align-top whitespace-nowrap">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {def.code}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-muted-foreground">
                            {def.unit?.name ?? `Unit #${def.unitId}`}
                          </span>
                          {def.unit?.level && (
                            <span className="pulse-chip-neutral rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                              {def.unit.level}
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="min-w-[230px] max-w-[300px] px-4 py-4 align-top whitespace-normal">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] leading-snug font-semibold text-foreground">
                          {def.metric}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {def.service} · {def.scope}
                        </span>
                        {def.description && (
                          <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground/85">
                            {def.description}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="min-w-[155px] max-w-[200px] px-4 py-4 align-top whitespace-normal">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {def.target}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {def.periodMeasurement && (
                            <span className="pulse-chip-neutral rounded px-2 py-0.5 text-[10.5px] font-medium">
                              {def.periodMeasurement}
                            </span>
                          )}
                        </div>
                        {def.sourceData && (
                          <span className="text-[11.5px] leading-snug text-muted-foreground">
                            {def.sourceData}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="min-w-[200px] max-w-[260px] px-4 py-4 align-top whitespace-normal">
                      {def.scoringScheme ? (
                        <div className="flex flex-col gap-1.5">
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                            <SlidersHorizontal
                              aria-hidden="true"
                              className="size-3 shrink-0 text-[var(--pulse-red-text)]"
                            />
                            {def.scoringScheme.code}
                          </span>
                          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                            {summarizeScoringScheme(def.scoringScheme)}
                          </p>
                        </div>
                      ) : (
                        <span className="pulse-chip-warn inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                          Manual / Belum ditautkan
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-4 py-4 text-right align-top font-mono text-sm font-bold tabular-nums whitespace-nowrap text-foreground">
                      {def.weight}
                    </TableCell>

                    <TableCell className="px-4 py-4 align-top whitespace-nowrap">
                      <span
                        className={
                          def.isActive
                            ? "pulse-chip-good inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            : "pulse-chip-neutral inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        }
                      >
                        {def.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </TableCell>

                    {canManage && (
                      <TableCell className="px-4 py-4 pr-5 text-right align-top whitespace-nowrap">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Aksi untuk ${def.code}`}
                              />
                            }
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(def)}>
                              <Pencil className="size-4" />
                              Edit Master KPI
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => handleDelete(def)}
                            >
                              <Trash2 className="size-4" />
                              Hapus KPI
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {filteredDefinitions.length > 0 && (
          <TablePagination
            page={kpiPagination.page}
            pageSize={kpiPagination.pageSize}
            total={kpiPagination.total}
            totalPages={kpiPagination.totalPages}
            itemLabel="KPI"
            onPageChange={kpiPagination.setPage}
            onPageSizeChange={kpiPagination.setPageSize}
          />
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Master KPI" : "Tambah Master KPI"}
            </DialogTitle>
            <DialogDescription>
              Lengkapi detail KPI dan hubungkan ke skema Master Scoring agar
              perhitungan skor di halaman Input KPI berjalan otomatis.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Unit Kerja (L1 / L2)</Label>
                <Select
                  value={unitId}
                  onValueChange={(v) => setUnitId(v ?? "")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(() => {
                        const u = units.find(
                          (item) => String(item.id) === unitId
                        );
                        return u ? `${u.name} (${u.level})` : "Pilih unit";
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.name} ({u.level})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-code">Kode KPI</Label>
                <Input
                  id="kpi-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="NIM1-MTTO"
                  required
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-service">Service</Label>
                <Input
                  id="kpi-service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  placeholder="Network Incident Management"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-scope">Scope of Work</Label>
                <Input
                  id="kpi-scope"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  placeholder="Alarm Monitoring & Ticketing"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kpi-metric">Metrik / Nama KPI</Label>
              <Input
                id="kpi-metric"
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
                placeholder="MTTO (Mean Time To Open)"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-target">Target SLA</Label>
                <Input
                  id="kpi-target"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="<= 10 Menit / >= 97%"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Periode Pengukuran</Label>
                <Select
                  value={periodMeasurement}
                  onValueChange={(v) => setPeriodMeasurement(v ?? "Monthly")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{periodMeasurement}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PERIOD_MEASUREMENTS.map((pm) => (
                      <SelectItem key={pm} value={pm}>
                        {pm}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-weight">Bobot (Weight Poin)</Label>
                <Input
                  id="kpi-weight"
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  required
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-source">Sumber Data</Label>
                <Input
                  id="kpi-source"
                  value={sourceData}
                  onChange={(e) => setSourceData(e.target.value)}
                  placeholder="INAP / IPDM / Ticketing System / Evita"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Master Scoring</Label>
                <Select
                  value={scoringSchemeId}
                  onValueChange={(v) => setScoringSchemeId(v ?? "none")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {scoringSchemeId === "none"
                        ? "Tanpa Master Scoring (Input Manual)"
                        : selectedScheme
                          ? `${selectedScheme.code} - ${selectedScheme.name}`
                          : "Pilih Master Scoring"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      Tanpa Master Scoring (Input Manual)
                    </SelectItem>
                    {scoringSchemes.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.code} - {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Live scoring preview when a Master Scoring is selected */}
            {selectedScheme && (
              <div className="rounded-[12px] border border-border bg-muted/40 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">
                    Pratinjau Skor Otomatis ({selectedScheme.code})
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    Bobot KPI: {previewWeight} poin
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {selectedScheme.tiers.map((tier, idx) => (
                    <div
                      key={tier.id ?? idx}
                      className="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium text-foreground">
                        {formatTierCondition(tier, selectedScheme.unitLabel)}
                      </span>
                      <span className="shrink-0 font-mono font-bold tabular-nums text-[var(--pulse-red-text)]">
                        {roundScore(previewWeight * tier.scoreRatio)} pt (
                        {Math.round(tier.scoreRatio * 100)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kpi-desc">Deskripsi KPI (Opsional)</Label>
              <Input
                id="kpi-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Penjelasan definisi dan cara pengukuran KPI"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="kpi-criteria">
                Catatan Kriteria Tambahan (Opsional)
              </Label>
              <Input
                id="kpi-criteria"
                value={scoringCriteria}
                onChange={(e) => setScoringCriteria(e.target.value)}
                placeholder="Kosongkan untuk mengisi otomatis dari Master Scoring"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="kpi-order">Urutan</Label>
                <Input
                  id="kpi-order"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="font-mono"
                />
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-border p-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    KPI Aktif
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Muncul pada form Input KPI bulanan
                  </p>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="pulse-btn-primary border-0"
              >
                {saving ? "Menyimpan..." : "Simpan Master KPI"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Massal Master KPI (Excel / CSV)</DialogTitle>
            <DialogDescription>
              Salin baris dari Excel (dipisahkan Tab) atau CSV dengan urutan
              kolom:
              <br />
              <code className="text-xs">
                unitCode, code, service, scope, metric, target, weight,
                scoringSchemeCode, periodMeasurement, sourceData
              </code>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleBulkImport} className="flex flex-col gap-4">
            <textarea
              value={importRaw}
              onChange={(e) => setImportRaw(e.target.value)}
              rows={8}
              placeholder={
                "NIM_L1\tNIM1-MTTO\tNetwork Incident\tTicketing\tMTTO\t<= 10 Menit\t4\tMTTO_MIN_10_15\tMonthly\tINAP"
              }
              className="w-full rounded-[10px] border border-input bg-background p-3 font-mono text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setImportOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={importing}
                className="pulse-btn-primary border-0"
              >
                {importing ? "Mengimport..." : "Proses Import"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
