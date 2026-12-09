import { z } from "zod";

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
});

export const updateUserPayloadSchema = createUserPayloadSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export type CreateUserPayload = z.infer<typeof createUserPayloadSchema>;
export type UpdateUserPayload = z.infer<typeof updateUserPayloadSchema>;

export interface UserDto {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toUserDto(row: {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): UserDto {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    name: row.name,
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
