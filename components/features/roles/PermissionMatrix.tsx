"use client";

import * as React from "react";
import { Loader2, Lock, RotateCcw, Save, Search, Trash2 } from "lucide-react";
import { Can } from "@/components/features/auth/Can";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PERMISSIONS, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import type { PermissionDto, PermissionGroupDto, RoleDto } from "@/types";

const STANDARD_ACTIONS = ["read", "create", "update", "delete"] as const;
const STANDARD_ACTION_SET = new Set<string>(STANDARD_ACTIONS);

const ACTION_LABELS: Record<string, string> = {
  read: "Read",
  create: "Create",
  update: "Update",
  delete: "Delete",
};

interface PermissionMatrixProps {
  role: RoleDto | null;
  permissionGroups: PermissionGroupDto[];
  checkedPermissionIds: number[];
  hasChanges: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  userPermissions: readonly string[];
  isSuperadmin: boolean;
  onTogglePermission: (permissionId: number, checked: boolean) => void;
  onToggleGroup: (permissionIds: number[], selectAll: boolean) => void;
  onReset: () => void;
  onSave: () => void;
  onDelete: (role: RoleDto) => void;
}

function PermissionCellCheckbox({
  permission,
  checked,
  disabled,
  onToggle,
}: {
  permission: PermissionDto | undefined;
  checked: boolean;
  disabled: boolean;
  onToggle: (id: number, next: boolean) => void;
}) {
  if (!permission) {
    return <span className="text-xs text-muted-foreground/40">—</span>;
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="inline-flex items-center justify-center p-1" />
        }
      >
        <Checkbox
          aria-label={permission.code}
          checked={checked}
          disabled={disabled}
          onCheckedChange={(next) => onToggle(permission.id, Boolean(next))}
        />
      </TooltipTrigger>
      <TooltipContent side="top">
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-[11px] font-semibold">
            {permission.code}
          </span>
          {permission.description && (
            <span className="text-[11px] opacity-85">
              {permission.description}
            </span>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export function PermissionMatrix({
  role,
  permissionGroups,
  checkedPermissionIds,
  hasChanges,
  isSaving,
  isDeleting,
  userPermissions,
  isSuperadmin,
  onTogglePermission,
  onToggleGroup,
  onReset,
  onSave,
  onDelete,
}: PermissionMatrixProps) {
  const [search, setSearch] = React.useState("");

  const filteredGroups = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return permissionGroups;
    return permissionGroups.filter(
      (group) =>
        group.resource.toLowerCase().includes(q) ||
        group.permissions.some(
          (p) =>
            p.code.toLowerCase().includes(q) ||
            (p.description ?? "").toLowerCase().includes(q)
        )
    );
  }, [permissionGroups, search]);

  if (!role) {
    return (
      <div className="flex min-h-72 items-center justify-center p-8 text-sm text-muted-foreground">
        Pilih salah satu role di sisi kiri untuk mengatur hak aksesnya.
      </div>
    );
  }

  const isRoleSuperadmin = role.code === SUPERADMIN_ROLE_CODE;
  const canEdit =
    !isRoleSuperadmin &&
    (isSuperadmin || userPermissions.includes(PERMISSIONS.ROLES_UPDATE));

  const allPermissionIds = permissionGroups.flatMap((g) =>
    g.permissions.map((p) => p.id)
  );
  const allActive =
    isRoleSuperadmin ||
    (allPermissionIds.length > 0 &&
      allPermissionIds.every((id) => checkedPermissionIds.includes(id)));

  return (
    <div className="flex min-w-0 flex-col">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b px-5 py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight">
              {role.name}
            </h2>
            <Badge variant="secondary" className="font-mono text-[11px]">
              {role.code}
            </Badge>
            {role.isSystem && (
              <Badge variant="outline" className="gap-1 text-[11px]">
                <Lock className="size-3" />
                System
              </Badge>
            )}
          </div>
          {role.description && (
            <p className="text-xs text-muted-foreground">{role.description}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Can
            permissions={userPermissions}
            isSuperadmin={isSuperadmin}
            require={PERMISSIONS.ROLES_DELETE}
          >
            {!role.isSystem && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={isDeleting || isSaving}
                onClick={() => onDelete(role)}
              >
                {isDeleting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                Hapus
              </Button>
            )}
          </Can>

          {canEdit && hasChanges && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={onReset}
              >
                <RotateCcw className="size-3.5" />
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={onSave}
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {isSaving ? "Menyimpan..." : "Simpan"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filter & Global Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-5 py-2.5">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter modul atau izin..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        {isRoleSuperadmin ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5 shrink-0" />
            <span>Akses penuh terkunci untuk superadmin</span>
          </div>
        ) : (
          canEdit && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={isSaving}
              onClick={() => onToggleGroup(allPermissionIds, !allActive)}
            >
              {allActive ? "Matikan semua izin" : "Pilih semua izin"}
            </Button>
          )
        )}
      </div>

      {/* Compact Resource x Action Matrix Table */}
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-40 pl-5">Modul</TableHead>
            <TableHead className="w-14 text-center">All</TableHead>
            {STANDARD_ACTIONS.map((action) => (
              <TableHead key={action} className="w-20 text-center">
                {ACTION_LABELS[action]}
              </TableHead>
            ))}
            <TableHead className="pr-5">Lainnya</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {filteredGroups.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={7}
                className="py-8 text-center text-xs text-muted-foreground"
              >
                Modul atau permission tidak ditemukan.
              </TableCell>
            </TableRow>
          ) : (
            filteredGroups.map((group) => {
              const byAction = new Map(
                group.permissions.map((p) => [p.action.toLowerCase(), p])
              );
              const customPermissions = group.permissions.filter(
                (p) => !STANDARD_ACTION_SET.has(p.action.toLowerCase())
              );

              const groupIds = group.permissions.map((p) => p.id);
              const activeCount = isRoleSuperadmin
                ? groupIds.length
                : groupIds.filter((id) => checkedPermissionIds.includes(id))
                    .length;
              const allRowSelected =
                groupIds.length > 0 && activeCount === groupIds.length;

              return (
                <TableRow key={group.resource}>
                  <TableCell className="pl-5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium capitalize">
                        {group.resource}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        {activeCount}/{groupIds.length}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell className="text-center">
                    <Checkbox
                      aria-label={`Pilih semua izin ${group.resource}`}
                      checked={allRowSelected}
                      disabled={!canEdit || isSaving}
                      onCheckedChange={(next) =>
                        onToggleGroup(groupIds, Boolean(next))
                      }
                    />
                  </TableCell>

                  {STANDARD_ACTIONS.map((action) => {
                    const perm = byAction.get(action);
                    const checked =
                      isRoleSuperadmin ||
                      (perm ? checkedPermissionIds.includes(perm.id) : false);

                    return (
                      <TableCell key={action} className="text-center">
                        <PermissionCellCheckbox
                          permission={perm}
                          checked={checked}
                          disabled={!canEdit || isSaving}
                          onToggle={onTogglePermission}
                        />
                      </TableCell>
                    );
                  })}

                  <TableCell className="pr-5">
                    {customPermissions.length === 0 ? (
                      <span className="text-xs text-muted-foreground/40">
                        —
                      </span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {customPermissions.map((perm) => {
                          const checked =
                            isRoleSuperadmin ||
                            checkedPermissionIds.includes(perm.id);

                          return (
                            <Tooltip key={perm.id}>
                              <TooltipTrigger
                                render={
                                  <label
                                    className={cn(
                                      "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors",
                                      checked
                                        ? "border-primary/40 bg-primary/5 text-foreground"
                                        : "border-border text-muted-foreground hover:bg-muted/50",
                                      (!canEdit || isSaving) &&
                                        "cursor-not-allowed opacity-70"
                                    )}
                                  />
                                }
                              >
                                <Checkbox
                                  aria-label={perm.code}
                                  checked={checked}
                                  disabled={!canEdit || isSaving}
                                  onCheckedChange={(next) =>
                                    onTogglePermission(perm.id, Boolean(next))
                                  }
                                />
                                <span className="font-mono text-[11px]">
                                  {perm.action}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="top">
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-mono text-[11px] font-semibold">
                                    {perm.code}
                                  </span>
                                  {perm.description && (
                                    <span className="text-[11px] opacity-85">
                                      {perm.description}
                                    </span>
                                  )}
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          );
                        })}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
