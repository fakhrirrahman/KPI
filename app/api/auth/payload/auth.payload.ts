import { z } from "zod";
import type {
  RoleSummary,
  UserAccess,
  UserUnitAssignment,
} from "@/lib/auth/rbac";
import { loginSchema } from "@/lib/validations/auth";

export const loginPayloadSchema = loginSchema;

export type LoginPayload = z.infer<typeof loginPayloadSchema>;

export const changePasswordPayloadSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Password saat ini wajib diisi.")
      .max(128, "Password terlalu panjang."),
    newPassword: z
      .string()
      .min(8, "Password baru minimal 8 karakter.")
      .max(128, "Password baru maksimal 128 karakter."),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi password baru wajib diisi."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password baru tidak cocok.",
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ["newPassword"],
    message: "Password baru harus berbeda dari password saat ini.",
  });

export type ChangePasswordPayload = z.infer<typeof changePasswordPayloadSchema>;

export const updateProfilePayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(100, "Nama lengkap maksimal 100 karakter."),
  email: z
    .email("Format email tidak valid.")
    .transform((v) => v.trim().toLowerCase()),
  username: z
    .string()
    .trim()
    .max(40, "Username maksimal 40 karakter.")
    .refine(
      (v) => v === "" || /^[a-zA-Z0-9._-]{3,40}$/.test(v),
      "Username 3-40 karakter (huruf, angka, titik, garis bawah, atau strip)."
    )
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .nullable()
    .optional(),
  nik: z
    .string()
    .trim()
    .max(32, "NIK maksimal 32 karakter.")
    .refine(
      (v) => v === "" || /^[a-zA-Z0-9._-]{3,32}$/.test(v),
      "NIK 3-32 karakter (angka, huruf, titik, atau strip)."
    )
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
});

export type UpdateProfilePayload = z.infer<typeof updateProfilePayloadSchema>;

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
