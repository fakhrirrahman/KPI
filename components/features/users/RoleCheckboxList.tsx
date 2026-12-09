"use client";

import { Lock } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import type { RoleDto } from "@/types";

interface RoleCheckboxListProps {
  roles: RoleDto[];
  selectedRoleIds: number[];
  isSuperadmin: boolean;
  lockOwnSuperadmin?: boolean;
  disabled?: boolean;
  onChange: (nextRoleIds: number[]) => void;
}

export function RoleCheckboxList({
  roles,
  selectedRoleIds,
  isSuperadmin,
  lockOwnSuperadmin = false,
  disabled = false,
  onChange,
}: RoleCheckboxListProps) {
  function handleToggle(roleId: number, checked: boolean) {
    if (checked) {
      onChange(Array.from(new Set([...selectedRoleIds, roleId])));
    } else {
      onChange(selectedRoleIds.filter((id) => id !== roleId));
    }
  }

  return (
    <div className="divide-y overflow-hidden rounded-lg border">
      {roles.map((role) => {
        const isLocked =
          (role.code === SUPERADMIN_ROLE_CODE && !isSuperadmin) ||
          (lockOwnSuperadmin && role.code === SUPERADMIN_ROLE_CODE);
        const isChecked = selectedRoleIds.includes(role.id);

        return (
          <label
            key={role.id}
            className={cn(
              "flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm transition-colors hover:bg-muted/40",
              (disabled || isLocked) && "cursor-not-allowed opacity-60"
            )}
          >
            <span className="flex items-center gap-2.5">
              <Checkbox
                checked={isChecked}
                disabled={disabled || isLocked}
                onCheckedChange={(checked) =>
                  handleToggle(role.id, Boolean(checked))
                }
              />
              <span className="font-medium">{role.name}</span>
              <code className="font-mono text-[11px] text-muted-foreground">
                {role.code}
              </code>
            </span>
            {isLocked && <Lock className="size-3.5 text-muted-foreground" />}
          </label>
        );
      })}
    </div>
  );
}
