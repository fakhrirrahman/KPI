import { z } from "zod";
import type { RoleSummary } from "@/lib/auth/rbac";
import type { UserDto } from "@/types/user";

export type { UserDto };

export const createUserPayloadSchema = z.object({
  email: z.email("Format email tidak valid."),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter.")
    .max(50, "Username maksimal 50 karakter.")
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
  roleIds: z.array(z.number().int().positive()).optional(),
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
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter.")
      .max(100, "Nama maksimal 100 karakter.")
      .optional()
      .nullable(),
    password: z.string().min(8, "Password minimal 8 karakter.").optional(),
    isActive: z.boolean().optional(),
    roleIds: z.array(z.number().int().positive()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export const assignUserRolesPayloadSchema = z.object({
  roleIds: z.array(z.number().int().positive()),
});

export type CreateUserPayload = z.infer<typeof createUserPayloadSchema>;
export type UpdateUserPayload = z.infer<typeof updateUserPayloadSchema>;
export type AssignUserRolesPayload = z.infer<
  typeof assignUserRolesPayloadSchema
>;

export function toUserDto(row: {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles?: ReadonlyArray<{
    role: RoleSummary | null;
  }>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): UserDto {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    name: row.name,
    isActive: row.isActive,
    roles: (row.roles ?? [])
      .map((ur) => ur.role)
      .filter((role): role is RoleSummary => role !== null)
      .map((role) => ({
        id: role.id,
        code: role.code,
        name: role.name,
        isSystem: role.isSystem,
      })),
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
