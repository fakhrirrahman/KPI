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
import {
  DEFAULT_ROLE_CODES,
  PERMISSIONS,
  SUPERADMIN_ROLE_CODE,
} from "@/lib/auth/permissions";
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
            placeholder="Cari nama, email, username, unit..."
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
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Pengguna
            </TableHead>
            <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Username
            </TableHead>
            <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Peran
            </TableHead>
            <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Unit Kerja
            </TableHead>
            <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Status
            </TableHead>
            <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Aksi
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={6}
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
              const targetHasAllUnits =
                targetIsSuperadmin ||
                user.roles.some(
                  (r) =>
                    r.code === DEFAULT_ROLE_CODES.ADMIN ||
                    r.code === DEFAULT_ROLE_CODES.STAKEHOLDER
                );
              const assignedUnits = Array.from(
                new Map(
                  user.unitAssignments
                    .filter((ua) => ua.unit !== null)
                    .map((ua) => [ua.unit!.id, ua.unit!])
                ).values()
              );
              const canManageTarget = !targetIsSuperadmin || isSuperadmin;

              return (
                <TableRow key={user.id}>
                  <TableCell className="px-4 py-3.5 pl-5">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-foreground">
                        {user.name ?? "-"}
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

                  <TableCell className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                    <div>{user.username ? `@${user.username}` : "-"}</div>
                    {user.nik && (
                      <div className="text-[11px] text-muted-foreground/80">
                        NIK: {user.nik}
                      </div>
                    )}
                  </TableCell>

                  <TableCell className="px-4 py-3.5 whitespace-normal">
                    <div className="flex flex-wrap gap-1">
                      {user.roles.length === 0 ? (
                        <Badge variant="outline">Tanpa Peran</Badge>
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

                  <TableCell className="px-4 py-3.5 whitespace-normal">
                    <div className="flex flex-wrap gap-1">
                      {targetHasAllUnits ? (
                        <span className="pulse-chip-ok rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                          Semua Unit
                        </span>
                      ) : assignedUnits.length > 0 ? (
                        assignedUnits.map((unit) => (
                          <span
                            key={unit.id}
                            className="pulse-chip-na rounded-md px-2 py-0.5 text-[11px] font-medium"
                          >
                            {unit.name}{" "}
                            <span className="font-mono text-[10px]">
                              ({unit.level})
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="pulse-chip-warn rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                          Belum diatur
                        </span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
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

                  <TableCell className="px-4 py-3.5 pr-5 text-right">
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
