import { z } from "zod";
import { toPermissionDto } from "@/app/api/permissions/payload/permission.payload";
import type { RoleDto } from "@/types/rbac";

export type { RoleDto };

export const createRolePayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Kode role minimal 2 karakter.")
    .max(50, "Kode role maksimal 50 karakter.")
    .regex(
      /^[a-z0-9_-]+$/,
      "Kode role hanya boleh berisi huruf kecil, angka, tanda hubung (-), atau underscore (_)."
    ),
  name: z
    .string()
    .trim()
    .min(2, "Nama role minimal 2 karakter.")
    .max(100, "Nama role maksimal 100 karakter."),
  description: z
    .string()
    .trim()
    .max(255, "Deskripsi maksimal 255 karakter.")
    .optional()
    .nullable(),
  permissionIds: z.array(z.number().int().positive()).optional(),
});

export const updateRolePayloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama role minimal 2 karakter.")
      .max(100, "Nama role maksimal 100 karakter.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(255, "Deskripsi maksimal 255 karakter.")
      .optional()
      .nullable(),
    permissionIds: z.array(z.number().int().positive()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export const syncRolePermissionsPayloadSchema = z.object({
  permissionIds: z.array(z.number().int().positive()),
});

export type CreateRolePayload = z.infer<typeof createRolePayloadSchema>;
export type UpdateRolePayload = z.infer<typeof updateRolePayloadSchema>;
export type SyncRolePermissionsPayload = z.infer<
  typeof syncRolePermissionsPayloadSchema
>;

export function toRoleDto(row: {
  id: number;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  users?: ReadonlyArray<unknown>;
  permissions?: ReadonlyArray<{
    permission: {
      id: number;
      code: string;
      resource: string;
      action: string;
      description: string | null;
    } | null;
  }>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): RoleDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    userCount: row.users?.length ?? 0,
    permissions: (row.permissions ?? [])
      .flatMap((rp) => (rp.permission ? [toPermissionDto(rp.permission)] : []))
      .sort((a, b) => a.code.localeCompare(b.code)),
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
