"use client";

import * as React from "react";
import {
  Check,
  Loader2,
  Lock,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Can } from "@/components/features/auth/Can";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import {
  DEFAULT_ROLE_CODES,
  PERMISSIONS,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import type { RoleDto, UserDto } from "@/types";

interface UsersManagerProps {
  initialUsers: UserDto[];
  roles: RoleDto[];
  currentUserId: number;
  userPermissions: readonly string[];
  isSuperadmin: boolean;
}

interface ApiErrorPayload {
  ok: false;
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function UsersManager({
  initialUsers,
  roles,
  currentUserId,
  userPermissions,
  isSuperadmin,
}: UsersManagerProps) {
  const [users, setUsers] = React.useState<UserDto[]>(initialUsers);
  const [search, setSearch] = React.useState("");

  // Create dialog state
  const defaultEmployeeRoleId =
    roles.find((r) => r.code === DEFAULT_ROLE_CODES.EMPLOYEE)?.id ?? null;
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createName, setCreateName] = React.useState("");
  const [createEmail, setCreateEmail] = React.useState("");
  const [createUsername, setCreateUsername] = React.useState("");
  const [createPassword, setCreatePassword] = React.useState("");
  const [createIsActive, setCreateIsActive] = React.useState(true);
  const [createRoleIds, setCreateRoleIds] = React.useState<number[]>(
    defaultEmployeeRoleId ? [defaultEmployeeRoleId] : []
  );
  const [createErrors, setCreateErrors] = React.useState<
    Record<string, string[]>
  >({});
  const [isCreating, setIsCreating] = React.useState(false);

  // Edit dialog state
  const [editingUser, setEditingUser] = React.useState<UserDto | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editEmail, setEditEmail] = React.useState("");
  const [editUsername, setEditUsername] = React.useState("");
  const [editPassword, setEditPassword] = React.useState("");
  const [editIsActive, setEditIsActive] = React.useState(true);
  const [editRoleIds, setEditRoleIds] = React.useState<number[]>([]);
  const [editErrors, setEditErrors] = React.useState<Record<string, string[]>>(
    {}
  );
  const [isUpdating, setIsUpdating] = React.useState(false);

  const [deletingUserId, setDeletingUserId] = React.useState<number | null>(
    null
  );

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.name ?? "").toLowerCase().includes(q) ||
        (u.username ?? "").toLowerCase().includes(q) ||
        u.roles.some(
          (r) =>
            r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
        )
    );
  }, [users, search]);

  function resetCreateForm() {
    setCreateName("");
    setCreateEmail("");
    setCreateUsername("");
    setCreatePassword("");
    setCreateIsActive(true);
    setCreateRoleIds(defaultEmployeeRoleId ? [defaultEmployeeRoleId] : []);
    setCreateErrors({});
  }

  function openEditDialog(user: UserDto) {
    setEditingUser(user);
    setEditName(user.name ?? "");
    setEditEmail(user.email);
    setEditUsername(user.username ?? "");
    setEditPassword("");
    setEditIsActive(user.isActive);
    setEditRoleIds(user.roles.map((r) => r.id));
    setEditErrors({});
  }

  function toggleRoleSelection(
    roleId: number,
    roleCode: string,
    setter: React.Dispatch<React.SetStateAction<number[]>>
  ) {
    if (roleCode === SUPERADMIN_ROLE_CODE && !isSuperadmin) return;
    setter((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId]
    );
  }

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);
    setCreateErrors({});

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim() || null,
          email: createEmail.trim(),
          username: createUsername.trim() || null,
          password: createPassword,
          isActive: createIsActive,
          roleIds: createRoleIds,
        }),
      });

      const body = (await res.json()) as
        | { ok: true; data: UserDto }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        const message =
          (!body.ok && body.error?.message) || "Gagal menambahkan user.";
        if (!body.ok && body.error?.details) {
          setCreateErrors(body.error.details);
        }
        toast.add({
          title: "Gagal menambahkan user",
          description: message,
          type: "error",
        });
        return;
      }

      setUsers((prev) => [body.data, ...prev]);
      setCreateOpen(false);
      resetCreateForm();
      toast.add({
        title: "User berhasil dibuat",
        description: `Akun ${body.data.email} siap digunakan.`,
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

  async function handleEditSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;

    setIsUpdating(true);
    setEditErrors({});

    const payload: Record<string, unknown> = {
      name: editName.trim() || null,
      email: editEmail.trim(),
      username: editUsername.trim() || null,
      isActive: editIsActive,
      roleIds: editRoleIds,
    };

    if (editPassword.length > 0) {
      payload.password = editPassword;
    }

    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json()) as
        | { ok: true; data: UserDto }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        const message =
          (!body.ok && body.error?.message) || "Gagal memperbarui user.";
        if (!body.ok && body.error?.details) {
          setEditErrors(body.error.details);
        }
        toast.add({
          title: "Gagal memperbarui user",
          description: message,
          type: "error",
        });
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === body.data.id ? body.data : u))
      );
      setEditingUser(null);
      toast.add({
        title: "User diperbarui",
        description: `Perubahan untuk ${body.data.email} tersimpan.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleDeleteUser(user: UserDto) {
    if (user.id === currentUserId) return;
    setDeletingUserId(user.id);

    try {
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });

      if (!res.ok) {
        const body = (await res.json()) as ApiErrorPayload;
        toast.add({
          title: "Gagal menghapus user",
          description: body.error?.message || "Terjadi kesalahan.",
          type: "error",
        });
        return;
      }

      setUsers((prev) => prev.filter((u) => u.id !== user.id));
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
    <>
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4" />
              Daftar Pengguna ({users.length})
            </CardTitle>
            <CardDescription>
              Kelola akun pengguna, status aktif, dan penetapan role RBAC.
            </CardDescription>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, role..."
                className="pl-8 sm:w-64"
              />
            </div>

            <Can
              permissions={userPermissions}
              isSuperadmin={isSuperadmin}
              require={PERMISSIONS.USERS_CREATE}
            >
              <Button
                type="button"
                onClick={() => {
                  resetCreateForm();
                  setCreateOpen(true);
                }}
              >
                <UserPlus className="size-4" />
                Tambah User
              </Button>
            </Can>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pengguna</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Tidak ada pengguna yang cocok.
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const targetIsSuperadmin = user.roles.some(
                    (r) => r.code === SUPERADMIN_ROLE_CODE
                  );
                  const canManageTarget = !targetIsSuperadmin || isSuperadmin;

                  return (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {user.name ?? "—"}
                            {isSelf && (
                              <span className="ml-1.5 text-xs text-muted-foreground">
                                (kamu)
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {user.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {user.username ? `@${user.username}` : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {user.roles.length === 0 ? (
                            <Badge variant="outline">No Role</Badge>
                          ) : (
                            user.roles.map((role) => (
                              <Badge
                                key={role.id}
                                variant={
                                  role.code === SUPERADMIN_ROLE_CODE
                                    ? "default"
                                    : "secondary"
                                }
                              >
                                {role.name}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={user.isActive ? "outline" : "destructive"}
                        >
                          {user.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Can
                            permissions={userPermissions}
                            isSuperadmin={isSuperadmin}
                            require={PERMISSIONS.USERS_UPDATE}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Edit ${user.email}`}
                              disabled={!canManageTarget}
                              onClick={() => openEditDialog(user)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                          </Can>

                          <Can
                            permissions={userPermissions}
                            isSuperadmin={isSuperadmin}
                            require={PERMISSIONS.USERS_DELETE}
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Hapus ${user.email}`}
                              disabled={
                                isSelf ||
                                !canManageTarget ||
                                deletingUserId === user.id
                              }
                              onClick={() => handleDeleteUser(user)}
                            >
                              {deletingUserId === user.id ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <Trash2 className="size-4 text-destructive" />
                              )}
                            </Button>
                          </Can>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog Tambah User */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah User Baru</DialogTitle>
            <DialogDescription>
              Isi detail akun dan pilih satu atau lebih role RBAC.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field data-invalid={Boolean(createErrors.name?.length)}>
                <FieldLabel htmlFor="create-name">Nama</FieldLabel>
                <Input
                  id="create-name"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="Nama lengkap"
                  disabled={isCreating}
                  required
                />
                {createErrors.name?.[0] && (
                  <FieldError>{createErrors.name[0]}</FieldError>
                )}
              </Field>

              <Field data-invalid={Boolean(createErrors.email?.length)}>
                <FieldLabel htmlFor="create-email">Email</FieldLabel>
                <Input
                  id="create-email"
                  type="email"
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  placeholder="user@kpi.local"
                  disabled={isCreating}
                  required
                />
                {createErrors.email?.[0] && (
                  <FieldError>{createErrors.email[0]}</FieldError>
                )}
              </Field>

              <Field data-invalid={Boolean(createErrors.username?.length)}>
                <FieldLabel htmlFor="create-username">
                  Username (Opsional)
                </FieldLabel>
                <Input
                  id="create-username"
                  value={createUsername}
                  onChange={(e) => setCreateUsername(e.target.value)}
                  placeholder="mis. budi.santoso"
                  disabled={isCreating}
                />
                {createErrors.username?.[0] && (
                  <FieldError>{createErrors.username[0]}</FieldError>
                )}
              </Field>

              <Field data-invalid={Boolean(createErrors.password?.length)}>
                <FieldLabel htmlFor="create-password">Password</FieldLabel>
                <Input
                  id="create-password"
                  type="password"
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  disabled={isCreating}
                  required
                />
                {createErrors.password?.[0] && (
                  <FieldError>{createErrors.password[0]}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel>Roles</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {roles.map((role) => {
                    const locked =
                      role.code === SUPERADMIN_ROLE_CODE && !isSuperadmin;
                    const checked = createRoleIds.includes(role.id);
                    return (
                      <button
                        key={role.id}
                        type="button"
                        disabled={locked || isCreating}
                        onClick={() =>
                          toggleRoleSelection(
                            role.id,
                            role.code,
                            setCreateRoleIds
                          )
                        }
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                          checked
                            ? "border-primary bg-primary/5"
                            : "border-border hover:bg-muted/50"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded border",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background"
                          )}
                        >
                          {checked && <Check className="size-3" />}
                        </span>
                        <span className="truncate font-medium">{role.name}</span>
                        {locked && (
                          <Lock className="ml-auto size-3 text-muted-foreground" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isCreating}
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <UserPlus className="size-4" />
                )}
                {isCreating ? "Menyimpan..." : "Simpan User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Edit User & Role */}
      <Dialog
        open={editingUser !== null}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit User &amp; Role</DialogTitle>
            <DialogDescription>
              Perbarui profil, password, status aktif, atau role untuk{" "}
              {editingUser?.email}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field data-invalid={Boolean(editErrors.name?.length)}>
                <FieldLabel htmlFor="edit-name">Nama</FieldLabel>
                <Input
                  id="edit-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  disabled={isUpdating}
                />
                {editErrors.name?.[0] && (
                  <FieldError>{editErrors.name[0]}</FieldError>
                )}
              </Field>

              <Field data-invalid={Boolean(editErrors.email?.length)}>
                <FieldLabel htmlFor="edit-email">Email</FieldLabel>
                <Input
                  id="edit-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  disabled={isUpdating}
                  required
                />
                {editErrors.email?.[0] && (
                  <FieldError>{editErrors.email[0]}</FieldError>
                )}
              </Field>

              <Field data-invalid={Boolean(editErrors.username?.length)}>
                <FieldLabel htmlFor="edit-username">Username</FieldLabel>
                <Input
                  id="edit-username"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="Opsional"
                  disabled={isUpdating}
                />
                {editErrors.username?.[0] && (
                  <FieldError>{editErrors.username[0]}</FieldError>
                )}
              </Field>

              <Field data-invalid={Boolean(editErrors.password?.length)}>
                <FieldLabel htmlFor="edit-password">
                  Password Baru (Opsional)
                </FieldLabel>
                <Input
                  id="edit-password"
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak diganti"
                  disabled={isUpdating}
                />
                {editErrors.password?.[0] && (
                  <FieldError>{editErrors.password[0]}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel>Status Akun</FieldLabel>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={editIsActive ? "default" : "outline"}
                    disabled={isUpdating}
                    onClick={() => setEditIsActive(true)}
                  >
                    Aktif
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={!editIsActive ? "destructive" : "outline"}
                    disabled={isUpdating || editingUser?.id === currentUserId}
                    onClick={() => setEditIsActive(false)}
                  >
                    Nonaktif
                  </Button>
                </div>
              </Field>

              <Field>
                <FieldLabel>Roles</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {roles.map((role) => {
                    const locked =
                      (role.code === SUPERADMIN_ROLE_CODE && !isSuperadmin) ||
                      (editingUser?.id === currentUserId &&
                        role.code === SUPERADMIN_ROLE_CODE &&
                        isSuperadmin);
                    const checked = editRoleIds.includes(role.id);
                    return (
                      <button
                        key={role.id}
                        type="button"
                        disabled={locked || isUpdating}
                        onClick={() =>
                          toggleRoleSelection(role.id, role.code, setEditRoleIds)
                        }
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                          checked
                            ? "border-primary bg-primary/5"
                            : "border-border hover:bg-muted/50"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded border",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background"
                          )}
                        >
                          {checked && <Check className="size-3" />}
                        </span>
                        <span className="truncate font-medium">{role.name}</span>
                        {locked && (
                          <Lock className="ml-auto size-3 text-muted-foreground" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isUpdating}
                onClick={() => setEditingUser(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isUpdating}>
                {isUpdating && <Loader2 className="size-4 animate-spin" />}
                {isUpdating ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
