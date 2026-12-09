"use client";

import * as React from "react";
import {
  Check,
  Loader2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Can } from "@/components/features/auth/Can";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import { PERMISSIONS, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import type { PermissionGroupDto, RoleDto } from "@/types/rbac";

interface RolesManagerProps {
  initialRoles: RoleDto[];
  permissionGroups: PermissionGroupDto[];
  userPermissions: readonly string[];
  isSuperadmin: boolean;
}

export function RolesManager({
  initialRoles,
  permissionGroups,
  userPermissions,
  isSuperadmin,
}: RolesManagerProps) {
  const [roles, setRoles] = React.useState<RoleDto[]>(initialRoles);
  const [selectedRoleId, setSelectedRoleId] = React.useState<number | null>(
    initialRoles[0]?.id ?? null
  );
  const [checkedPermissionIds, setCheckedPermissionIds] = React.useState<
    number[]
  >(initialRoles[0]?.permissions.map((p) => p.id) ?? []);

  const [newCode, setNewCode] = React.useState("");
  const [newName, setNewName] = React.useState("");
  const [newDescription, setNewDescription] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);
  const [isSavingPerms, setIsSavingPerms] = React.useState(false);
  const [deletingRoleId, setDeletingRoleId] = React.useState<number | null>(
    null
  );

  const selectedRole =
    roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null;
  const isSelectedSuperadmin = selectedRole?.code === SUPERADMIN_ROLE_CODE;
  const canUpdateRole =
    isSuperadmin || userPermissions.includes(PERMISSIONS.ROLES_UPDATE);

  function selectRole(role: RoleDto) {
    setSelectedRoleId(role.id);
    setCheckedPermissionIds(role.permissions.map((p) => p.id));
  }

  function togglePermission(permissionId: number) {
    if (isSelectedSuperadmin || !canUpdateRole) return;
    setCheckedPermissionIds((prev) =>
      prev.includes(permissionId)
        ? prev.filter((id) => id !== permissionId)
        : [...prev, permissionId]
    );
  }

  async function handleCreateRole(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);

    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode,
          name: newName,
          description: newDescription || null,
        }),
      });

      const body = (await res.json()) as
        | { ok: true; data: RoleDto }
        | { ok: false; error?: { message?: string } };

      if (!res.ok || !body.ok) {
        toast.add({
          title: "Gagal membuat role",
          description:
            (!body.ok && body.error?.message) || "Periksa kembali input role.",
          type: "error",
        });
        return;
      }

      setRoles((prev) => [...prev, body.data]);
      selectRole(body.data);
      setNewCode("");
      setNewName("");
      setNewDescription("");
      toast.add({
        title: "Role dibuat",
        description: `Role '${body.data.name}' berhasil ditambahkan.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSavePermissions() {
    if (!selectedRole || isSelectedSuperadmin) return;
    setIsSavingPerms(true);

    try {
      const res = await fetch(`/api/roles/${selectedRole.id}/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissionIds: checkedPermissionIds }),
      });

      const body = (await res.json()) as
        | { ok: true; data: RoleDto }
        | { ok: false; error?: { message?: string } };

      if (!res.ok || !body.ok) {
        toast.add({
          title: "Gagal menyimpan permission",
          description:
            (!body.ok && body.error?.message) || "Terjadi kesalahan.",
          type: "error",
        });
        return;
      }

      setRoles((prev) =>
        prev.map((r) => (r.id === body.data.id ? body.data : r))
      );
      setCheckedPermissionIds(body.data.permissions.map((p) => p.id));
      toast.add({
        title: "Permission diperbarui",
        description: `Hak akses untuk role '${body.data.name}' langsung aktif.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setIsSavingPerms(false);
    }
  }

  async function handleDeleteRole(role: RoleDto) {
    if (role.isSystem) return;
    setDeletingRoleId(role.id);

    try {
      const res = await fetch(`/api/roles/${role.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const body = (await res.json()) as {
          ok: false;
          error?: { message?: string };
        };
        toast.add({
          title: "Gagal menghapus role",
          description: body.error?.message || "Terjadi kesalahan.",
          type: "error",
        });
        return;
      }

      const remaining = roles.filter((r) => r.id !== role.id);
      setRoles(remaining);
      if (selectedRoleId === role.id) {
        const next = remaining[0] ?? null;
        setSelectedRoleId(next?.id ?? null);
        setCheckedPermissionIds(next?.permissions.map((p) => p.id) ?? []);
      }

      toast.add({
        title: "Role dihapus",
        description: `Role '${role.name}' berhasil dihapus.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setDeletingRoleId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4" />
              Daftar Role
            </CardTitle>
            <CardDescription>
              Pilih role untuk melihat atau mengatur hak aksesnya.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {roles.map((role) => {
              const isSelected = selectedRole?.id === role.id;
              return (
                <div
                  key={role.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors",
                    isSelected
                      ? "border-primary bg-accent/60"
                      : "border-border hover:bg-muted/50"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectRole(role)}
                    className="flex min-w-0 flex-1 flex-col text-left"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span className="truncate">{role.name}</span>
                      {role.isSystem && (
                        <Lock className="size-3 shrink-0 text-muted-foreground" />
                      )}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {role.code} · {role.permissions.length} izin ·{" "}
                      {role.userCount} user
                    </span>
                  </button>
                  <Can
                    permissions={userPermissions}
                    isSuperadmin={isSuperadmin}
                    require={PERMISSIONS.ROLES_DELETE}
                  >
                    {!role.isSystem && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Hapus role ${role.name}`}
                        disabled={deletingRoleId === role.id}
                        onClick={() => handleDeleteRole(role)}
                      >
                        {deletingRoleId === role.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Trash2 className="size-4 text-destructive" />
                        )}
                      </Button>
                    )}
                  </Can>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Can
          permissions={userPermissions}
          isSuperadmin={isSuperadmin}
          require={PERMISSIONS.ROLES_CREATE}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="size-4" />
                Tambah Role Baru
              </CardTitle>
              <CardDescription>
                Buat role kustom lalu pilih permission di panel kanan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateRole}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="role-code">Kode Role</FieldLabel>
                    <Input
                      id="role-code"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      placeholder="contoh: hr_viewer"
                      disabled={isCreating}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="role-name">Nama Role</FieldLabel>
                    <Input
                      id="role-name"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="contoh: HR Viewer"
                      disabled={isCreating}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="role-desc">Deskripsi</FieldLabel>
                    <Input
                      id="role-desc"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Opsional"
                      disabled={isCreating}
                    />
                  </Field>
                  <Button type="submit" disabled={isCreating}>
                    {isCreating ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Plus className="size-4" />
                    )}
                    {isCreating ? "Menyimpan..." : "Buat Role"}
                  </Button>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
        </Can>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base">
              {selectedRole
                ? `Matriks Permission — ${selectedRole.name}`
                : "Matriks Permission"}
            </CardTitle>
            <CardDescription>
              {selectedRole?.description ??
                "Pilih salah satu role di sebelah kiri untuk mengelola izin."}
            </CardDescription>
          </div>

          <Can
            permissions={userPermissions}
            isSuperadmin={isSuperadmin}
            require={PERMISSIONS.ROLES_UPDATE}
          >
            {selectedRole && !isSelectedSuperadmin && (
              <Button
                type="button"
                size="sm"
                onClick={handleSavePermissions}
                disabled={isSavingPerms}
              >
                {isSavingPerms ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {isSavingPerms ? "Menyimpan..." : "Simpan Izin"}
              </Button>
            )}
          </Can>
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {isSelectedSuperadmin && (
            <div className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <Lock className="size-4 shrink-0" />
              Role <strong>superadmin</strong> selalu memiliki akses penuh ke
              seluruh permission sistem.
            </div>
          )}

          {permissionGroups.map((group, idx) => (
            <div key={group.resource} className="flex flex-col gap-3">
              {idx > 0 && <Separator />}
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {group.resource}
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {group.permissions.map((perm) => {
                  const isChecked =
                    isSelectedSuperadmin ||
                    checkedPermissionIds.includes(perm.id);

                  return (
                    <button
                      key={perm.id}
                      type="button"
                      disabled={isSelectedSuperadmin || !canUpdateRole}
                      onClick={() => togglePermission(perm.id)}
                      className={cn(
                        "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70",
                        isChecked
                          ? "border-primary bg-primary/5"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border",
                          isChecked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background"
                        )}
                      >
                        {isChecked && <Check className="size-3" />}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-xs font-medium">{perm.code}</span>
                        {perm.description && (
                          <span className="text-xs text-muted-foreground">
                            {perm.description}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
