"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { Can } from "@/components/features/auth/Can";
import { CreateUserDialog } from "@/components/features/users/CreateUserDialog";
import { EditUserDialog } from "@/components/features/users/EditUserDialog";
import { UsersTable } from "@/components/features/users/UsersTable";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type { RoleDto, UserDto } from "@/types";

interface UsersWorkspaceProps {
  initialUsers: UserDto[];
  roles: RoleDto[];
  units: UnitDto[];
  currentUserId: number;
  userPermissions: readonly string[];
  isSuperadmin: boolean;
}

export function UsersWorkspace({
  initialUsers,
  roles,
  units,
  currentUserId,
  userPermissions,
  isSuperadmin,
}: UsersWorkspaceProps) {
  const router = useRouter();
  const [users, setUsers] = React.useState<UserDto[]>(initialUsers);

  const refreshUsers = React.useCallback(async () => {
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; data?: UserDto[] };
      if (res.ok && json.ok && json.data) {
        setUsers(json.data);
      }
    } catch {
      // Abaikan gangguan sementara
    }
  }, []);

  useRealtimeSync(["user-access"], () => {
    void refreshUsers();
  });
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<UserDto | null>(null);
  const [deletingUserId, setDeletingUserId] = React.useState<number | null>(
    null
  );

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole =
        roleFilter === "all" || u.roles.some((r) => r.code === roleFilter);
      if (!matchesRole) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.name ?? "").toLowerCase().includes(q) ||
        (u.username ?? "").toLowerCase().includes(q) ||
        u.unitAssignments.some(
          (ua) =>
            (ua.unit?.name ?? "").toLowerCase().includes(q) ||
            (ua.unit?.code ?? "").toLowerCase().includes(q)
        )
      );
    });
  }, [users, search, roleFilter]);

  async function handleDeleteUser(user: UserDto) {
    if (user.id === currentUserId) return;
    setDeletingUserId(user.id);

    try {
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });

      if (!res.ok) {
        const body = (await res.json()) as {
          ok: false;
          error?: { message?: string };
        };
        toast.add({
          title: "Gagal menghapus user",
          description: body.error?.message || "Terjadi kesalahan.",
          type: "error",
        });
        return;
      }

      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      router.refresh();
      toast.add({
        title: "User dihapus",
        description: `Akun ${user.email} telah dihapus.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setDeletingUserId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
              {users.length}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Kelola akun pengguna, status aktif, dan penetapan role RBAC.
          </p>
        </div>

        <Can
          permissions={userPermissions}
          isSuperadmin={isSuperadmin}
          require={PERMISSIONS.USERS_CREATE}
        >
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <UserPlus className="size-4" />
            Tambah User
          </Button>
        </Can>
      </div>

      <UsersTable
        users={filteredUsers}
        roles={roles}
        search={search}
        roleFilter={roleFilter}
        currentUserId={currentUserId}
        deletingUserId={deletingUserId}
        userPermissions={userPermissions}
        isSuperadmin={isSuperadmin}
        onSearchChange={setSearch}
        onRoleFilterChange={setRoleFilter}
        onEdit={setEditingUser}
        onDelete={handleDeleteUser}
      />

      <CreateUserDialog
        open={createOpen}
        roles={roles}
        units={units}
        isSuperadmin={isSuperadmin}
        onOpenChange={setCreateOpen}
        onCreated={(created) => {
          setUsers((prev) => [created, ...prev]);
          router.refresh();
        }}
      />

      <EditUserDialog
        user={editingUser}
        roles={roles}
        units={units}
        currentUserId={currentUserId}
        isSuperadmin={isSuperadmin}
        onClose={() => setEditingUser(null)}
        onUpdated={(updated) => {
          setUsers((prev) =>
            prev.map((u) => (u.id === updated.id ? updated : u))
          );
          router.refresh();
        }}
      />
    </div>
  );
}
