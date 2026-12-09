export interface PermissionDto {
  id: number;
  code: string;
  resource: string;
  action: string;
  description: string | null;
}

export interface PermissionGroupDto {
  resource: string;
  permissions: PermissionDto[];
}

export interface RoleDto {
  id: number;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: PermissionDto[];
  createdAt: string;
  updatedAt: string;
}
