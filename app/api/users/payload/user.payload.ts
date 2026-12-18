import { z } from "zod";
import type {
  RoleSummary,
  UnitSummary,
  UserUnitAssignment,
} from "@/lib/auth/rbac";
import type { UserDto } from "@/types/user";

export type { UserDto };

export const roleAssignmentInputSchema = z.object({
  roleId: z.number().int().positive(),
  unitId: z.number().int().positive().nullable().optional(),
});

export type RoleAssignmentInput = z.infer<typeof roleAssignmentInputSchema>;

export const createUserPayloadSchema = z.object({
  email: z.email("Format email tidak valid."),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter.")
    .max(50, "Username maksimal 50 karakter.")
    .optional()
    .nullable(),
  nik: z
    .string()
    .trim()
    .min(2, "NIK minimal 2 karakter.")
    .max(40, "NIK maksimal 40 karakter.")
    .optional()
    .nullable(),
  name: z
    .string()
    .trim()
    .min(2, "Nama minimal 2 karakter.")
    .max(100, "Nama maksimal 100 karakter.")
    .optional()
    .nullable(),
  password: z.string().min(8, "Password minimal 8 karakter."),
  isActive: z.boolean().default(true),
  roleIds: z
    .array(z.number().int().positive())
    .min(1, "Minimal satu role harus dipilih.")
    .optional(),
  roleAssignments: z
    .array(roleAssignmentInputSchema)
    .min(1, "Minimal satu role harus dipilih.")
    .optional(),
});

export const updateUserPayloadSchema = z
  .object({
    email: z.email("Format email tidak valid.").optional(),
    username: z
      .string()
      .trim()
      .min(3, "Username minimal 3 karakter.")
      .max(50, "Username maksimal 50 karakter.")
      .optional()
      .nullable(),
    nik: z
      .string()
      .trim()
      .min(2, "NIK minimal 2 karakter.")
      .max(40, "NIK maksimal 40 karakter.")
      .optional()
      .nullable(),
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter.")
      .max(100, "Nama maksimal 100 karakter.")
      .optional()
      .nullable(),
    password: z.string().min(8, "Password minimal 8 karakter.").optional(),
    isActive: z.boolean().optional(),
    roleIds: z
      .array(z.number().int().positive())
      .min(1, "Minimal satu role harus dipilih.")
      .optional(),
    roleAssignments: z
      .array(roleAssignmentInputSchema)
      .min(1, "Minimal satu role harus dipilih.")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export const assignUserRolesPayloadSchema = z
  .object({
    roleIds: z
      .array(z.number().int().positive())
      .min(1, "Minimal satu role harus dipilih.")
      .optional(),
    roleAssignments: z
      .array(roleAssignmentInputSchema)
      .min(1, "Minimal satu role harus dipilih.")
      .optional(),
  })
  .refine(
    (data) =>
      data.roleIds !== undefined || data.roleAssignments !== undefined,
    {
      message: "Harus menyertakan roleIds atau roleAssignments.",
    }
  );

export type CreateUserPayload = z.infer<typeof createUserPayloadSchema>;
export type UpdateUserPayload = z.infer<typeof updateUserPayloadSchema>;
export type AssignUserRolesPayload = z.infer<
  typeof assignUserRolesPayloadSchema
>;

export function toUserDto(row: {
  id: number;
  email: string;
  username: string | null;
  nik: string | null;
  name: string | null;
  isActive: boolean;
  roles?: ReadonlyArray<{
    id: number;
    unitId: number | null;
    role: RoleSummary | null;
    unit?: UnitSummary | null;
  }>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): UserDto {
  const roleMap = new Map<number, RoleSummary>();
  const unitAssignments: UserUnitAssignment[] = [];

  for (const ur of row.roles ?? []) {
    if (!ur.role) continue;

    roleMap.set(ur.role.id, {
      id: ur.role.id,
      code: ur.role.code,
      name: ur.role.name,
      isSystem: ur.role.isSystem,
    });

    unitAssignments.push({
      id: ur.id,
      roleId: ur.role.id,
      roleCode: ur.role.code,
      roleName: ur.role.name,
      unitId: ur.unitId,
      unit: ur.unit
        ? {
            id: ur.unit.id,
            code: ur.unit.code,
            name: ur.unit.name,
            level: ur.unit.level,
            unitGroupId: ur.unit.unitGroupId,
          }
        : null,
    });
  }

  return {
    id: row.id,
    email: row.email,
    username: row.username,
    nik: row.nik,
    name: row.name,
    isActive: row.isActive,
    roles: Array.from(roleMap.values()),
    unitAssignments,
    createdAt:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : row.createdAt.toString(),
    updatedAt:
      row.updatedAt instanceof Date
        ? row.updatedAt.toISOString()
        : row.updatedAt.toString(),
  };
}
