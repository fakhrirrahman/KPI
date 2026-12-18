"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";
import type { PersonnelDto } from "@/app/api/personnel/payload/personnel.payload";
import type { LeaderOptionDto } from "@/app/api/personnel/service/personnel.service";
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
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { CoachingRoleLevel } from "@/lib/coaching/rules";

interface UnitOption {
  id: number;
  code: string;
  name: string;
  level: string;
}

interface PersonnelFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: PersonnelDto | null;
  units: UnitOption[];
  leaders: LeaderOptionDto[];
  actorRole: CoachingRoleLevel;
  actorNik: string | null;
  canDelete: boolean;
  onSaved: () => Promise<void>;
}

export function PersonnelFormDialog({
  open,
  onOpenChange,
  editing,
  units,
  leaders,
  actorRole,
  actorNik,
  canDelete,
  onSaved,
}: PersonnelFormDialogProps) {
  const isSupervisor = actorRole === "supervisor";
  const [nik, setNik] = React.useState("");
  const [name, setName] = React.useState("");
  const [position, setPosition] = React.useState("");
  const [unitId, setUnitId] = React.useState<string>(
    units[0] ? String(units[0].id) : ""
  );
  const [teamLeaderNik, setTeamLeaderNik] = React.useState("");
  const [supervisorNik, setSupervisorNik] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  const [syncedKey, setSyncedKey] = React.useState<string>("");
  const targetKey = open ? (editing ? `edit-${editing.id}` : "create") : "";
  if (targetKey !== syncedKey) {
    setSyncedKey(targetKey);
    if (open) {
      if (editing) {
        setNik(editing.nik);
        setName(editing.name);
        setPosition(editing.position ?? "");
        setUnitId(String(editing.unitId));
        setTeamLeaderNik(editing.teamLeaderNik ?? "");
        setSupervisorNik(editing.supervisorNik ?? "");
        setIsActive(editing.isActive);
      } else {
        setNik("");
        setName("");
        setPosition("");
        setUnitId(units[0] ? String(units[0].id) : "");
        setTeamLeaderNik("");
        setSupervisorNik(isSupervisor && actorNik ? actorNik : "");
        setIsActive(true);
      }
    }
  }

  const tlCandidates = React.useMemo(
    () =>
      leaders.filter(
        (l) =>
          l.roleCodes.includes("leader") ||
          l.roleCodes.includes("tl") ||
          l.roleCodes.includes("supervisor") ||
          l.roleCodes.includes("admin") ||
          l.roleCodes.includes("superadmin")
      ),
    [leaders]
  );

  const spvCandidates = React.useMemo(
    () =>
      leaders.filter(
        (l) =>
          l.roleCodes.includes("leader") ||
          l.roleCodes.includes("supervisor") ||
          l.roleCodes.includes("admin") ||
          l.roleCodes.includes("superadmin")
      ),
    [leaders]
  );

  const selectedUnit = units.find((u) => String(u.id) === unitId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unitId) {
      toast.add({
        title: "Unit kerja wajib dipilih",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/personnel/${editing.id}` : "/api/personnel";
      const method = editing ? "PATCH" : "POST";
      const body = editing
        ? {
            name: name.trim(),
            position: position.trim() || null,
            unitId: Number(unitId),
            teamLeaderNik: teamLeaderNik.trim() || null,
            ...(isSupervisor ? {} : { supervisorNik: supervisorNik.trim() || null }),
            isActive,
          }
        : {
            nik: nik.trim(),
            name: name.trim(),
            position: position.trim() || null,
            unitId: Number(unitId),
            teamLeaderNik: teamLeaderNik.trim() || null,
            supervisorNik: isSupervisor
              ? actorNik || null
              : supervisorNik.trim() || null,
            isActive,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal menyimpan data anggota.");
      }

      toast.add({
        title: editing
          ? "Data anggota diperbarui"
          : "Anggota baru ditambahkan",
        description: `${name.trim()} (${nik.trim()})`,
        type: "success",
      });
      onOpenChange(false);
      await onSaved();
    } catch (error) {
      toast.add({
        title: "Gagal menyimpan anggota",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing || !canDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/personnel/${editing.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        throw new Error(json.error?.message || "Gagal menghapus data anggota.");
      }
      toast.add({
        title: "Data anggota dihapus",
        description: `${editing.name} (${editing.nik})`,
        type: "info",
      });
      onOpenChange(false);
      await onSaved();
    } catch (error) {
      toast.add({
        title: "Gagal menghapus anggota",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Data Anggota" : "Tambah Anggota / Personel"}
          </DialogTitle>
          <DialogDescription>
            Masukkan identitas anggota, unit kerja, dan atasan langsung (NIK Team
            Leader &amp; Supervisor) untuk pencatatan pembinaan SDM.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="person-nik">NIK *</Label>
              <Input
                id="person-nik"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="mis. 920145 atau NSOC-001"
                className="font-mono"
                disabled={Boolean(editing) || saving}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="person-name">Nama Lengkap *</Label>
              <Input
                id="person-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap anggota"
                disabled={saving}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="person-position">Jabatan / Posisi</Label>
              <Input
                id="person-position"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="mis. NOC Engineer L1"
                disabled={saving}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="person-unit">Unit Kerja *</Label>
              <Select
                value={unitId}
                onValueChange={(val) => {
                  if (val) setUnitId(val);
                }}
              >
                <SelectTrigger id="person-unit" className="w-full">
                  <SelectValue>
                    {selectedUnit
                      ? `${selectedUnit.name} (${selectedUnit.level})`
                      : "Pilih unit kerja..."}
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="person-tl">NIK Team Leader (Opsional)</Label>
              <Input
                id="person-tl"
                value={teamLeaderNik}
                onChange={(e) => setTeamLeaderNik(e.target.value)}
                placeholder="Ketik NIK TL atau pilih di bawah"
                className="font-mono"
                disabled={saving}
              />
              {tlCandidates.length > 0 && (
                <Select
                  value={
                    tlCandidates.some((l) => l.nik === teamLeaderNik)
                      ? teamLeaderNik
                      : "__none__"
                  }
                  onValueChange={(v) => {
                    if (v && v !== "__none__") setTeamLeaderNik(v);
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue>Pilih cepat dari akun TL...</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">
                      Pilih cepat dari akun TL...
                    </SelectItem>
                    {tlCandidates.map((l) => (
                      <SelectItem key={l.id} value={l.nik}>
                        {l.name} ({l.nik})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="person-spv">NIK Supervisor (Opsional)</Label>
              <Input
                id="person-spv"
                value={supervisorNik}
                onChange={(e) => setSupervisorNik(e.target.value)}
                placeholder="Ketik NIK Supervisor"
                className="font-mono"
                disabled={isSupervisor || saving}
              />
              {!isSupervisor && spvCandidates.length > 0 && (
                <Select
                  value={
                    spvCandidates.some((l) => l.nik === supervisorNik)
                      ? supervisorNik
                      : "__none__"
                  }
                  onValueChange={(v) => {
                    if (v && v !== "__none__") setSupervisorNik(v);
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue>Pilih cepat dari akun Supervisor...</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">
                      Pilih cepat dari akun Supervisor...
                    </SelectItem>
                    {spvCandidates.map((l) => (
                      <SelectItem key={l.id} value={l.nik}>
                        {l.name} ({l.nik})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          {editing && (
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Status Anggota Aktif
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Nonaktifkan jika anggota sudah pindah unit atau resign.
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>
          )}

          <DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
            {editing && canDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={deleting || saving}
              >
                {deleting ? (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Trash2 aria-hidden="true" className="size-4" />
                )}
                Hapus
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={saving || deleting}
                className="h-10 rounded-[10px] px-4"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={saving || deleting}
                className="pulse-btn-primary h-10 rounded-[10px] border-0 px-4"
              >
                {saving && (
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                )}
                Simpan Anggota
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
