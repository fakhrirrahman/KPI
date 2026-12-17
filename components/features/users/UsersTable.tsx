"use client";

import { Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { Can } from "@/components/features/auth/Can";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/ui/table-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { PERMISSIONS, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import type { RoleDto, UserDto } from "@/types";

interface UsersTableProps {
  users: UserDto[];
  roles: RoleDto[];
  search: string;
  roleFilter: string;
  currentUserId: number;
  deletingUserId: number | null;
  userPermissions: readonly string[];
  isSuperadmin: boolean;
  onSearchChange: (value: string) => void;
  onRoleFilterChange: (roleCode: string) => void;
  onEdit: (user: UserDto) => void;
  onDelete: (user: UserDto) => void;
}

export function UsersTable({
  users,
  roles,
  search,
  roleFilter,
  currentUserId,
  deletingUserId,
  userPermissions,
  isSuperadmin,
  onSearchChange,
  onRoleFilterChange,
  onEdit,
  onDelete,
}: UsersTableProps) {
  const userPagination = usePagination(users, 10);

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      {/* Compact Filter Toolbar */}
      <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama, email, username..."
            className="pl-8"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant={roleFilter === "all" ? "secondary" : "ghost"}
            onClick={() => onRoleFilterChange("all")}
          >
            Semua
          </Button>
          {roles.map((role) => (
            <Button
              key={role.id}
              type="button"
              size="xs"
              variant={roleFilter === role.code ? "secondary" : "ghost"}
              onClick={() => onRoleFilterChange(role.code)}
            >
              {role.name}
            </Button>
          ))}
        </div>
      </div>

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Pengguna</TableHead>
            <TableHead>Username</TableHead>
            <TableHead>Roles</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4 text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="py-10 text-center text-sm text-muted-foreground"
              >
                Tidak ada pengguna yang cocok dengan filter.
              </TableCell>
            </TableRow>
          ) : (
            userPagination.items.map((user) => {
              const isSelf = user.id === currentUserId;
              const targetIsSuperadmin = user.roles.some(
                (r) => r.code === SUPERADMIN_ROLE_CODE
              );
              const canManageTarget = !targetIsSuperadmin || isSuperadmin;

              return (
                <TableRow key={user.id}>
                  <TableCell className="pl-4">
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {user.name ?? "—"}
                        {isSelf && (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            (kamu)
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {user.email}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell className="font-mono text-xs text-muted-foreground">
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
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span
                        className={
                          user.isActive
                            ? "size-1.5 rounded-full bg-emerald-500"
                            : "size-1.5 rounded-full bg-destructive"
                        }
                      />
                      {user.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </TableCell>

                  <TableCell className="pr-4 text-right">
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
                          onClick={() => onEdit(user)}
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
                          onClick={() => onDelete(user)}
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
      {users.length > 0 && (
        <TablePagination
          page={userPagination.page}
          pageSize={userPagination.pageSize}
          total={userPagination.total}
          totalPages={userPagination.totalPages}
          itemLabel="pengguna"
          onPageChange={userPagination.setPage}
          onPageSizeChange={userPagination.setPageSize}
        />
      )}
    </div>
  );
}
