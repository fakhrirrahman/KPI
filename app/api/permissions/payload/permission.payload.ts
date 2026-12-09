import type { PermissionDto, PermissionGroupDto } from "@/types/rbac";

export type { PermissionDto, PermissionGroupDto };

export function toPermissionDto(row: {
  id: number;
  code: string;
  resource: string;
  action: string;
  description: string | null;
}): PermissionDto {
  return {
    id: row.id,
    code: row.code,
    resource: row.resource,
    action: row.action,
    description: row.description,
  };
}
