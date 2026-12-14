import { z } from "zod";
import type {
  RoleSummary,
  UserAccess,
  UserUnitAssignment,
} from "@/lib/auth/rbac";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

export const loginPayloadSchema = loginSchema;
export const registerPayloadSchema = registerSchema;

export type LoginPayload = z.infer<typeof loginPayloadSchema>;
export type RegisterPayload = z.infer<typeof registerPayloadSchema>;

export interface AuthUserDto {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  permissions: string[];
  isSuperadmin: boolean;
  hasAllUnitsAccess: boolean;
  allowedUnitIds: number[];
  unitAssignments: UserUnitAssignment[];
}

export function toAuthUserDto(access: UserAccess): AuthUserDto {
  return {
    id: access.userId,
    email: access.email,
    username: access.username,
    name: access.name,
    isActive: access.isActive,
    roles: access.roles,
    permissions: access.permissions,
    isSuperadmin: access.isSuperadmin,
    hasAllUnitsAccess: access.hasAllUnitsAccess,
    allowedUnitIds: access.allowedUnitIds,
    unitAssignments: access.unitAssignments,
  };
}
