"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Can } from "@/components/features/auth/Can";
import { CreateRoleDialog } from "@/components/features/roles/CreateRoleDialog";
import { PermissionMatrix } from "@/components/features/roles/PermissionMatrix";
import { RoleListNav } from "@/components/features/roles/RoleListNav";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { PERMISSIONS, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import type { PermissionGroupDto, RoleDto } from "@/types";

interface RolesWorkspaceProps {
  initialRoles: RoleDto[];
  permissionGroups: PermissionGroupDto[];
  userPermissions: readonly string[];
  isSuperadmin: boolean;
}

function sameIdSet(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((id) => setA.has(id));
}

export function RolesWorkspace({
  initialRoles,
  permissionGroups,
  userPermissions,
  isSuperadmin,
}: RolesWorkspaceProps) {
  const router = useRouter();
  const [roles, setRoles] = React.useState<RoleDto[]>(initialRoles);

  const refreshRoles = React.useCallback(async () => {
    try {
      const res = await fetch("/api/roles", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: RoleDto[] };
      if (res.ok && json.ok && json.data) {
        setRoles(json.data);
      }
    } catch {
      // Abaikan gangguan sementara
    }
  }, []);

  useRealtimeSync(["user-access"], () => {
    void refreshRoles();
    router.refresh();
  });
  const [selectedRoleId, setSelectedRoleId] = React.useState<number | null>(
    initialRoles[0]?.id ?? null
  );
  const [checkedPermissionIds, setCheckedPermissionIds] = React.useState<
    number[]
  >(initialRoles[0]?.permissions.map((p) => p.id) ?? []);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const selectedRole =
    roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null;

  const totalPermissions = React.useMemo(
    () =>
      permissionGroups.reduce((sum, g) => sum + g.permissions.length, 0),
    [permissionGroups]
  );

  const savedPermissionIds = React.useMemo(
    () => selectedRole?.permissions.map((p) => p.id) ?? [],
    [selectedRole]
  );

  const hasChanges =
    selectedRole !== null &&
    selectedRole.code !== SUPERADMIN_ROLE_CODE &&
    !sameIdSet(checkedPermissionIds, savedPermissionIds);

  function handleSelectRole(role: RoleDto) {
    setSelectedRoleId(role.id);
    setCheckedPermissionIds(role.permissions.map((p) => p.id));
  }

  function handleTogglePermission(permissionId: number, checked: boolean) {
    setCheckedPermissionIds((prev) =>
      checked
        ? Array.from(new Set([...prev, permissionId]))
        : prev.filter((id) => id !== permissionId)
    );
  }

  function handleToggleGroup(groupIds: number[], selectAll: boolean) {
    setCheckedPermissionIds((prev) => {
      if (selectAll) {
        return Array.from(new Set([...prev, ...groupIds]));
      }
      const removeSet = new Set(groupIds);
      return prev.filter((id) => !removeSet.has(id));
    });
  }

  function handleReset() {
    setCheckedPermissionIds(savedPermissionIds);
  }

  async function handleSavePermissions() {
    if (!selectedRole || selectedRole.code === SUPERADMIN_ROLE_CODE) return;
    setIsSaving(true);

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
      router.refresh();
      toast.add({
        title: "Permission diperbarui",
        description: `Hak akses untuk '${body.data.name}' langsung aktif.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteRole(role: RoleDto) {
    if (role.isSystem) return;
    setIsDeleting(true);

    try {
      const res = await fetch(`/api/roles/${role.id}`, { method: "DELETE" });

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
      const next = remaining[0] ?? null;
      setSelectedRoleId(next?.id ?? null);
      setCheckedPermissionIds(next?.permissions.map((p) => p.id) ?? []);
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
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Roles &amp; Permissions
          </h1>
          <p className="text-sm text-muted-foreground">
            Atur role dan kontrol akses fitur untuk seluruh pengguna workspace.
          </p>
        </div>

        <Can
          permissions={userPermissions}
          isSuperadmin={isSuperadmin}
          require={PERMISSIONS.ROLES_CREATE}
        >
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Role Baru
          </Button>
        </Can>
      </div>

      <div className="grid overflow-hidden rounded-xl border bg-card lg:grid-cols-[260px_1fr] lg:divide-x">
        <RoleListNav
          roles={roles}
          selectedRoleId={selectedRole?.id ?? null}
          totalPermissions={totalPermissions}
          onSelectRole={handleSelectRole}
        />

        <PermissionMatrix
          role={selectedRole}
          permissionGroups={permissionGroups}
          checkedPermissionIds={checkedPermissionIds}
          hasChanges={hasChanges}
          isSaving={isSaving}
          isDeleting={isDeleting}
          userPermissions={userPermissions}
          isSuperadmin={isSuperadmin}
          onTogglePermission={handleTogglePermission}
          onToggleGroup={handleToggleGroup}
          onReset={handleReset}
          onSave={handleSavePermissions}
          onDelete={handleDeleteRole}
        />
      </div>

      <CreateRoleDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(created) => {
          setRoles((prev) => [...prev, created]);
          handleSelectRole(created);
        }}
      />
    </div>
  );
}
