"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import type { UnitGroupDto } from "@/app/api/unit-groups/payload/unit-group.payload";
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
import { useRealtimeSync } from "@/hooks/use-realtime-sync";

interface UnitsWorkspaceProps {
  initialGroups: UnitGroupDto[];
  initialUnits: UnitDto[];
  canManage: boolean;
}

export function UnitsWorkspace({
  initialGroups,
  initialUnits,
  canManage,
}: UnitsWorkspaceProps) {
  const router = useRouter();
  const [groups, setGroups] = React.useState<UnitGroupDto[]>(initialGroups);
  const [units, setUnits] = React.useState<UnitDto[]>(initialUnits);
  const [selectedGroupId, setSelectedGroupId] = React.useState<string>("all");

  // Group dialog state
  const [groupDialogOpen, setGroupDialogOpen] = React.useState(false);
  const [editingGroup, setEditingGroup] = React.useState<UnitGroupDto | null>(
    null
  );
  const [groupCode, setGroupCode] = React.useState("");
  const [groupName, setGroupName] = React.useState("");
  const [groupInTotal, setGroupInTotal] = React.useState(true);
  const [groupSortOrder, setGroupSortOrder] = React.useState("0");
  const [groupSaving, setGroupSaving] = React.useState(false);

  // Unit dialog state
  const [unitDialogOpen, setUnitDialogOpen] = React.useState(false);
  const [editingUnit, setEditingUnit] = React.useState<UnitDto | null>(null);
  const [unitGroupId, setUnitGroupId] = React.useState("");
  const [unitCode, setUnitCode] = React.useState("");
  const [unitName, setUnitName] = React.useState("");
  const [unitLevel, setUnitLevel] = React.useState<"L1" | "L2" | "SUPPORTING">(
    "L2"
  );
  const [unitSortOrder, setUnitSortOrder] = React.useState("0");
  const [unitSaving, setUnitSaving] = React.useState(false);

  const refreshAll = React.useCallback(async () => {
    const [gRes, uRes] = await Promise.all([
      fetch("/api/unit-groups", { cache: "no-store" }),
      fetch("/api/units", { cache: "no-store" }),
    ]);
    const gJson = (await gRes.json()) as { ok: boolean; data?: UnitGroupDto[] };
    const uJson = (await uRes.json()) as { ok: boolean; data?: UnitDto[] };
    if (gJson.ok && gJson.data) setGroups(gJson.data);
    if (uJson.ok && uJson.data) setUnits(uJson.data);
    router.refresh();
  }, [router]);

  useRealtimeSync(["units", "unit-groups"], () => {
    void refreshAll();
  });

  function openCreateGroup() {
    setEditingGroup(null);
    setGroupCode("");
    setGroupName("");
    setGroupInTotal(true);
    setGroupSortOrder(String(groups.length + 1));
    setGroupDialogOpen(true);
  }

  function openEditGroup(group: UnitGroupDto) {
    setEditingGroup(group);
    setGroupCode(group.code);
    setGroupName(group.name);
    setGroupInTotal(group.inTotalScore);
    setGroupSortOrder(String(group.sortOrder));
    setGroupDialogOpen(true);
  }

  async function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    setGroupSaving(true);
    try {
      const url = editingGroup
        ? `/api/unit-groups/${editingGroup.id}`
        : "/api/unit-groups";
      const method = editingGroup ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: groupCode.trim(),
          name: groupName.trim(),
          inTotalScore: groupInTotal,
          sortOrder: Number(groupSortOrder) || 0,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal menyimpan grup unit.");
      }

      toast.add({
        title: editingGroup ? "Grup diperbarui" : "Grup dibuat",
        type: "success",
      });
      setGroupDialogOpen(false);
      await refreshAll();
    } catch (error) {
      toast.add({
        title: "Gagal menyimpan grup",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setGroupSaving(false);
    }
  }

  function openCreateUnit() {
    setEditingUnit(null);
    setUnitGroupId(
      selectedGroupId !== "all"
        ? selectedGroupId
        : groups[0]
          ? String(groups[0].id)
          : ""
    );
    setUnitCode("");
    setUnitName("");
    setUnitLevel("L2");
    setUnitSortOrder(String(units.length + 1));
    setUnitDialogOpen(true);
  }

  function openEditUnit(unit: UnitDto) {
    setEditingUnit(unit);
    setUnitGroupId(String(unit.unitGroupId));
    setUnitCode(unit.code);
    setUnitName(unit.name);
    setUnitLevel(
      unit.level === "L1" || unit.level === "SUPPORTING" ? unit.level : "L2"
    );
    setUnitSortOrder(String(unit.sortOrder));
    setUnitDialogOpen(true);
  }

  async function handleSaveUnit(e: React.FormEvent) {
    e.preventDefault();
    setUnitSaving(true);
    try {
      const url = editingUnit ? `/api/units/${editingUnit.id}` : "/api/units";
      const method = editingUnit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitGroupId: Number(unitGroupId),
          code: unitCode.trim(),
          name: unitName.trim(),
          level: unitLevel,
          sortOrder: Number(unitSortOrder) || 0,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal menyimpan unit.");
      }

      toast.add({
        title: editingUnit ? "Unit diperbarui" : "Unit dibuat",
        type: "success",
      });
      setUnitDialogOpen(false);
      await refreshAll();
    } catch (error) {
      toast.add({
        title: "Gagal menyimpan unit",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setUnitSaving(false);
    }
  }

  async function handleDeleteUnit(unit: UnitDto) {
    if (!window.confirm(`Hapus unit '${unit.name}' (${unit.code})?`)) return;

    try {
      const res = await fetch(`/api/units/${unit.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        throw new Error(json.error?.message || "Gagal menghapus unit.");
      }
      toast.add({ title: "Unit dihapus", type: "success" });
      await refreshAll();
    } catch (error) {
      toast.add({
        title: "Gagal menghapus unit",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    }
  }

  const activeGroup =
    selectedGroupId === "all"
      ? null
      : (groups.find((g) => String(g.id) === selectedGroupId) ?? null);

  const visibleUnits =
    selectedGroupId === "all"
      ? units
      : units.filter((u) => String(u.unitGroupId) === selectedGroupId);

  const unitPagination = usePagination(visibleUnits, 10);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Units & Groups
          </h1>
          <p className="text-sm text-muted-foreground">
            Struktur grup operasional, cakupan Total Score, dan daftar unit
            kerja.
          </p>
        </div>

        {canManage && (
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" onClick={openCreateGroup}>
              Tambah Grup
            </Button>
            <Button onClick={openCreateUnit} disabled={groups.length === 0}>
              <Plus aria-hidden="true" className="size-4" />
              Tambah Unit
            </Button>
          </div>
        )}
      </div>

      {/* Master-Detail Split Pane (no nested boxes) */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left: Group Selector List */}
        <aside
          aria-label="Daftar grup unit"
          className="rounded-xl border bg-card lg:col-span-4"
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Grup Unit
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {groups.length}
            </span>
          </div>

          <div className="divide-y">
            <button
              type="button"
              onClick={() => setSelectedGroupId("all")}
              aria-current={selectedGroupId === "all" ? "true" : undefined}
              className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors hover:bg-muted/50 ${
                selectedGroupId === "all"
                  ? "bg-muted/60 font-semibold text-foreground"
                  : "text-foreground"
              }`}
            >
              <span>Semua Unit</span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {units.length}
              </span>
            </button>

            {groups.map((group) => {
              const isSelected = selectedGroupId === String(group.id);
              return (
                <div
                  key={group.id}
                  className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
                    isSelected ? "bg-muted/60" : "hover:bg-muted/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId(String(group.id))}
                    aria-current={isSelected ? "true" : undefined}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`truncate text-sm ${
                          isSelected ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {group.name}
                      </span>
                      {!group.inTotalScore && (
                        <span className="rounded border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Supporting
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums">
                      <span>{group.code}</span>
                      <span>·</span>
                      <span>{group.unitCount ?? 0} unit</span>
                    </div>
                  </button>

                  {canManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Aksi grup ${group.name}`}
                          />
                        }
                      >
                        <MoreHorizontal aria-hidden="true" className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onClick={() => openEditGroup(group)}>
                          <Pencil aria-hidden="true" />
                          Edit Grup
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right: Single-Layer Unit Table */}
        <section
          aria-label="Daftar unit kerja"
          className="rounded-xl border bg-card lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold">
                {activeGroup ? activeGroup.name : "Semua Unit Kerja"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeGroup
                  ? activeGroup.inTotalScore
                    ? "Masuk perhitungan Total Score utama."
                    : "Dilaporkan terpisah sebagai Supporting."
                  : `${visibleUnits.length} unit terdaftar di ${groups.length} grup.`}
              </p>
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {visibleUnits.length} unit
            </span>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="w-16 px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    No
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Unit
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Grup
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Level
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Master KPI
                  </TableHead>
                  {canManage && (
                    <TableHead className="w-20 px-4 py-3.5 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Aksi
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleUnits.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canManage ? 6 : 5}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      Belum ada unit kerja pada grup ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  unitPagination.items.map((unit) => (
                    <TableRow key={unit.id}>
                      <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs text-muted-foreground tabular-nums">
                        {unit.sortOrder}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <div className="text-[13px] font-semibold text-foreground">
                          {unit.name}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {unit.code}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-xs text-muted-foreground">
                        {unit.unitGroup?.name ?? "-"}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <span className="pulse-chip-neutral rounded px-2 py-0.5 font-mono text-[11px] font-semibold">
                          {unit.level}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-right font-mono text-sm font-semibold tabular-nums">
                        {unit.kpiCount ?? 0}
                      </TableCell>
                      {canManage && (
                        <TableCell className="px-4 py-3.5 pr-5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Aksi unit ${unit.name}`}
                                />
                              }
                            >
                              <MoreHorizontal
                                aria-hidden="true"
                                className="size-4"
                              />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                              <DropdownMenuItem
                                onClick={() => openEditUnit(unit)}
                              >
                                <Pencil aria-hidden="true" />
                                Edit Unit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => void handleDeleteUnit(unit)}
                              >
                                <Trash2 aria-hidden="true" />
                                Hapus Unit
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
          {visibleUnits.length > 0 && (
            <TablePagination
              page={unitPagination.page}
              pageSize={unitPagination.pageSize}
              total={unitPagination.total}
              totalPages={unitPagination.totalPages}
              itemLabel="unit"
              onPageChange={unitPagination.setPage}
              onPageSizeChange={unitPagination.setPageSize}
            />
          )}
        </section>
      </div>

      {/* Group Dialog */}
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? "Edit Grup Unit" : "Tambah Grup Unit"}
            </DialogTitle>
            <DialogDescription>
              Atur nama, kode, urutan tampil, dan keikutsertaan dalam Total
              Score.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveGroup} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="group-code">Kode Grup</Label>
              <Input
                id="group-code"
                value={groupCode}
                onChange={(e) => setGroupCode(e.target.value)}
                placeholder="L2_SOC"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="group-name">Nama Grup</Label>
              <Input
                id="group-name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="L2 SOC"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="group-order">Urutan Tampil</Label>
              <Input
                id="group-order"
                type="number"
                min={0}
                value={groupSortOrder}
                onChange={(e) => setGroupSortOrder(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="text-sm font-medium">Masuk Total Score</div>
                <div className="text-xs text-muted-foreground">
                  Matikan untuk grup Supporting agar dilaporkan terpisah.
                </div>
              </div>
              <Switch
                checked={groupInTotal}
                onCheckedChange={setGroupInTotal}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGroupDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={groupSaving}>
                {groupSaving ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Unit Dialog */}
      <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingUnit ? "Edit Unit Kerja" : "Tambah Unit Kerja"}
            </DialogTitle>
            <DialogDescription>
              Hubungkan unit kerja ke grup unit dan tentukan levelnya.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveUnit} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="unit-group">Grup Unit</Label>
              <Select
                value={unitGroupId}
                onValueChange={(v) => setUnitGroupId(v ?? "")}
              >
                <SelectTrigger id="unit-group" className="w-full">
                  <SelectValue>
                    {(() => {
                      const g = groups.find(
                        (item) => String(item.id) === unitGroupId
                      );
                      return g ? `${g.name} (${g.code})` : "Pilih grup unit";
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name} ({g.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="unit-code">Kode Unit</Label>
              <Input
                id="unit-code"
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value)}
                placeholder="SIM"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="unit-name">Nama Unit</Label>
              <Input
                id="unit-name"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder="L2 SIM"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="unit-level">Level</Label>
                <Select
                  value={unitLevel}
                  onValueChange={(v) =>
                    setUnitLevel(
                      (v as "L1" | "L2" | "SUPPORTING") || "L2"
                    )
                  }
                >
                  <SelectTrigger id="unit-level" className="w-full">
                    <SelectValue>{unitLevel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="L1">L1</SelectItem>
                    <SelectItem value="L2">L2</SelectItem>
                    <SelectItem value="SUPPORTING">SUPPORTING</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="unit-order">Urutan Tampil</Label>
                <Input
                  id="unit-order"
                  type="number"
                  min={0}
                  value={unitSortOrder}
                  onChange={(e) => setUnitSortOrder(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUnitDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={unitSaving}>
                {unitSaving ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
