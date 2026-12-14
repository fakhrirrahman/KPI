"use client";

import * as React from "react";
import {
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type { KpiDefinitionDto } from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";

interface KpiMasterWorkspaceProps {
  initialDefinitions: KpiDefinitionDto[];
  units: UnitDto[];
  canManage: boolean;
}

export function KpiMasterWorkspace({
  initialDefinitions,
  units,
  canManage,
}: KpiMasterWorkspaceProps) {
  const [definitions, setDefinitions] =
    React.useState<KpiDefinitionDto[]>(initialDefinitions);
  const [filterUnitId, setFilterUnitId] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");

  // Create / Edit dialog
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<KpiDefinitionDto | null>(null);
  const [unitId, setUnitId] = React.useState(units[0] ? String(units[0].id) : "");
  const [code, setCode] = React.useState("");
  const [service, setService] = React.useState("");
  const [scope, setScope] = React.useState("");
  const [metric, setMetric] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [target, setTarget] = React.useState("");
  const [weight, setWeight] = React.useState("10");
  const [scoringCriteria, setScoringCriteria] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  // Bulk Import dialog (Excel paste TSV/CSV)
  const [importOpen, setImportOpen] = React.useState(false);
  const [importRaw, setImportRaw] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  async function refreshDefinitions() {
    const res = await fetch("/api/kpi-definitions");
    const json = (await res.json()) as {
      ok: boolean;
      data?: KpiDefinitionDto[];
    };
    if (json.ok && json.data) {
      setDefinitions(json.data);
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
    setCode("");
    setService("");
    setScope("");
    setMetric("");
    setDescription("");
    setTarget("");
    setWeight("10");
    setScoringCriteria("");
    setSortOrder(String(definitions.length + 1));
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(def: KpiDefinitionDto) {
    setEditing(def);
    setUnitId(String(def.unitId));
    setCode(def.code);
    setService(def.service);
    setScope(def.scope);
    setMetric(def.metric);
    setDescription(def.description ?? "");
    setTarget(def.target);
    setWeight(String(def.weight));
    setScoringCriteria(def.scoringCriteria ?? "");
    setSortOrder(String(def.sortOrder));
    setIsActive(def.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing
        ? `/api/kpi-definitions/${editing.id}`
        : "/api/kpi-definitions";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: Number(unitId),
          code: code.trim(),
          service: service.trim(),
          scope: scope.trim(),
          metric: metric.trim(),
          description: description.trim() || null,
          target: target.trim(),
          weight: Number(weight),
          scoringCriteria: scoringCriteria.trim() || null,
          sortOrder: Number(sortOrder) || 0,
          isActive,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal menyimpan Master KPI.");
      }

      toast.add({
        title: editing ? "Master KPI diperbarui" : "Master KPI dibuat",
        type: "success",
      });
      setDialogOpen(false);
      await refreshDefinitions();
    } catch (error) {
      toast.add({
        title: "Gagal menyimpan Master KPI",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(def: KpiDefinitionDto) {
    if (!window.confirm(`Hapus Master KPI '${def.code} - ${def.metric}'?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/kpi-definitions/${def.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        throw new Error(json.error?.message || "Gagal menghapus Master KPI.");
      }
      toast.add({ title: "Master KPI dihapus", type: "success" });
      await refreshDefinitions();
    } catch (error) {
      toast.add({
        title: "Gagal menghapus Master KPI",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    try {
      const lines = importRaw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length === 0) {
        throw new Error("Tempelkan minimal 1 baris data KPI dari Excel.");
      }

      const items = lines.map((line, index) => {
        const delimiter = line.includes("\t") ? "\t" : ",";
        const cols = line.split(delimiter).map((c) => c.trim());
        // Format: unitCode, code, service, scope, metric, target, weight, description?, scoringCriteria?
        if (cols.length < 7) {
          throw new Error(
            `Baris ${index + 1} kurang dari 7 kolom (unitCode, code, service, scope, metric, target, weight).`
          );
        }
        const parsedWeight = Number(cols[6]!.replace("%", "").replace(",", "."));
        if (Number.isNaN(parsedWeight)) {
          throw new Error(`Baris ${index + 1}: bobot '${cols[6]}' bukan angka.`);
        }
        return {
          unitCode: cols[0]!,
          code: cols[1]!,
          service: cols[2]!,
          scope: cols[3]!,
          metric: cols[4]!,
          target: cols[5]!,
          weight: parsedWeight,
          description: cols[7] || null,
          scoringCriteria: cols[8] || null,
          sortOrder: index + 1,
          isActive: true,
        };
      });

      const res = await fetch("/api/kpi-definitions/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { created: number; updated: number; total: number };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal mengimport data KPI.");
      }

      toast.add({
        title: "Import Master KPI selesai",
        description: `${json.data.created} dibuat, ${json.data.updated} diperbarui (total ${json.data.total}).`,
        type: "success",
      });
      setImportOpen(false);
      setImportRaw("");
      await refreshDefinitions();
    } catch (error) {
      toast.add({
        title: "Import gagal",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setImporting(false);
    }
  }

  const filtered = definitions.filter((def) => {
    if (filterUnitId !== "all" && String(def.unitId) !== filterUnitId) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        def.code.toLowerCase().includes(q) ||
        def.service.toLowerCase().includes(q) ||
        def.scope.toLowerCase().includes(q) ||
        def.metric.toLowerCase().includes(q) ||
        (def.unit?.name.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const activeWeightSum = filtered
    .filter((d) => d.isActive)
    .reduce((sum, d) => sum + d.weight, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Master KPI</h1>
          <p className="text-sm text-muted-foreground">
            Kelola daftar 120 KPI per unit kerja (Service, Scope, Metric,
            Target, Weight, Scoring Criteria).
          </p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="size-4" />
              Import Excel
            </Button>
            <Button
              size="sm"
              onClick={openCreate}
              disabled={units.length === 0}
            >
              <Plus className="size-4" />
              Tambah KPI
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ListChecks className="size-4" />
              Daftar Master KPI ({filtered.length})
            </CardTitle>
            <CardDescription className="mt-1">
              {filterUnitId !== "all" ? (
                <span>
                  Total bobot KPI aktif di unit ini:{" "}
                  <span
                    className={`font-mono font-semibold ${
                      Math.abs(activeWeightSum - 100) < 0.01
                        ? "text-foreground"
                        : "text-destructive"
                    }`}
                  >
                    {activeWeightSum.toFixed(2)}%
                  </span>{" "}
                  (ideal: 100%)
                </span>
              ) : (
                "Pilih salah satu unit untuk melihat total bobot KPI per unit."
              )}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode / metric..."
                className="h-9 w-56 pl-8"
              />
            </div>
            <Select
              value={filterUnitId}
              onValueChange={(v) => {
                if (v) setFilterUnitId(v);
              }}
            >
              <SelectTrigger className="w-48">
                <SelectValue>
                  {filterUnitId === "all"
                    ? `Semua Unit (${definitions.length})`
                    : (units.find((u) => String(u.id) === filterUnitId)?.name ??
                      "Pilih unit")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">
                  Semua Unit ({definitions.length})
                </SelectItem>
                {units.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.name} ({u.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Service / Scope</TableHead>
                  <TableHead>Metric</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead className="text-right">Bobot</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage && (
                    <TableHead className="w-24 text-right">Aksi</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canManage ? 8 : 7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Belum ada Master KPI. Gunakan tombol Tambah KPI atau
                      Import Excel.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((def) => (
                    <TableRow key={def.id}>
                      <TableCell className="font-mono font-medium">
                        {def.code}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono">
                          {def.unit?.code ?? def.unitId}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">{def.service}</div>
                        <div className="text-xs text-muted-foreground">
                          {def.scope}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="font-medium">{def.metric}</div>
                        {def.description && (
                          <div className="line-clamp-1 text-xs text-muted-foreground">
                            {def.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {def.target}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {def.weight}%
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium">
                          <span
                            aria-hidden="true"
                            className={`size-1.5 rounded-full ${
                              def.isActive
                                ? "bg-emerald-500"
                                : "bg-muted-foreground"
                            }`}
                          />
                          {def.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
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
                            <DropdownMenuContent align="end" className="w-40">
                              <DropdownMenuItem onClick={() => openEdit(def)}>
                                <Pencil aria-hidden="true" />
                                Edit KPI
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => void handleDelete(def)}
                              >
                                <Trash2 aria-hidden="true" />
                                Hapus KPI
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create / Edit KPI Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Master KPI" : "Tambah Master KPI"}
            </DialogTitle>
            <DialogDescription>
              Lengkapi definisi KPI untuk unit kerja terkait.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-unit">Unit</Label>
                <select
                  id="kpi-unit"
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  required
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                >
                  {units.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.name} ({u.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-code">Kode KPI (Unik)</Label>
                <Input
                  id="kpi-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="SIM-01"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-service">Service</Label>
                <Input
                  id="kpi-service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  placeholder="Security Incident"
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-scope">Scope</Label>
                <Input
                  id="kpi-scope"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  placeholder="SLA Response"
                  required
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="kpi-metric">Metric</Label>
              <Input
                id="kpi-metric"
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
                placeholder="MTTR Critical Incident <= 15 Menit"
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-target">Target</Label>
                <Input
                  id="kpi-target"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder=">= 99%"
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-weight">Bobot (%)</Label>
                <Input
                  id="kpi-weight"
                  type="number"
                  step="0.01"
                  min={0}
                  max={100}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="kpi-order">Urutan</Label>
                <Input
                  id="kpi-order"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="kpi-desc">Deskripsi</Label>
              <textarea
                id="kpi-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                placeholder="Penjelasan KPI (opsional)"
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="kpi-criteria">Scoring Criteria</Label>
              <textarea
                id="kpi-criteria"
                rows={2}
                value={scoringCriteria}
                onChange={(e) => setScoringCriteria(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                placeholder="Mis. >=99%: 100, 95-98%: 80, <95%: 50"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <span className="text-sm font-medium">KPI Aktif</span>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Excel Paste Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Master KPI dari Excel</DialogTitle>
            <DialogDescription>
              Copy baris dari Excel (dipisah Tab atau koma) tanpa header dengan
              urutan kolom:{" "}
              <span className="font-mono text-xs">
                unitCode, code, service, scope, metric, target, weight,
                description (opsional), scoringCriteria (opsional)
              </span>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBulkImport} className="space-y-4">
            <textarea
              rows={10}
              value={importRaw}
              onChange={(e) => setImportRaw(e.target.value)}
              placeholder={
                "SIM\tSIM-01\tIncident\tSLA\tMTTR <= 15m\t99%\t20\tDeskripsi\t>=99%:100"
              }
              className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs text-foreground"
              required
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setImportOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={importing}>
                {importing ? "Mengimport..." : "Import Sekarang"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
