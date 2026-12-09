"use client";

import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RoleDto } from "@/types";

interface RoleListNavProps {
  roles: RoleDto[];
  selectedRoleId: number | null;
  totalPermissions: number;
  onSelectRole: (role: RoleDto) => void;
}

export function RoleListNav({
  roles,
  selectedRoleId,
  totalPermissions,
  onSelectRole,
}: RoleListNavProps) {
  return (
    <aside className="flex flex-col">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Roles
        </span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {roles.length}
        </span>
      </div>

      <nav className="flex flex-col gap-0.5 p-2" aria-label="Role list">
        {roles.map((role) => {
          const isSelected = role.id === selectedRoleId;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => onSelectRole(role)}
              className={cn(
                "group flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors",
                isSelected
                  ? "bg-accent text-accent-foreground"
                  : "text-foreground/85 hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-medium">
                    {role.name}
                  </span>
                  {role.isSystem && (
                    <Lock className="size-3 shrink-0 text-muted-foreground" />
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="font-mono">{role.code}</span>
                  {" · "}
                  <span className="tabular-nums">{role.userCount} user</span>
                </p>
              </div>

              <span
                className={cn(
                  "shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                  isSelected
                    ? "bg-background/80 text-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {role.permissions.length}/{totalPermissions}
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
