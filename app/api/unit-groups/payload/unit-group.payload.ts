import { z } from "zod";

export const createUnitGroupPayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Kode grup minimal 2 karakter.")
    .max(50, "Kode grup maksimal 50 karakter."),
  name: z
    .string()
    .trim()
    .min(2, "Nama grup minimal 2 karakter.")
    .max(100, "Nama grup maksimal 100 karakter."),
  inTotalScore: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateUnitGroupPayloadSchema = z
  .object({
    code: z.string().trim().min(2).max(50).optional(),
    name: z.string().trim().min(2).max(100).optional(),
    inTotalScore: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export type CreateUnitGroupPayload = z.infer<
  typeof createUnitGroupPayloadSchema
>;
export type UpdateUnitGroupPayload = z.infer<
  typeof updateUnitGroupPayloadSchema
>;

export interface UnitGroupDto {
  id: number;
  code: string;
  name: string;
  inTotalScore: boolean;
  sortOrder: number;
  isActive: boolean;
  unitCount?: number;
  createdAt: string;
  updatedAt: string;
}

export function toUnitGroupDto(row: {
  id: number;
  code: string;
  name: string;
  inTotalScore: boolean;
  sortOrder: number;
  isActive: boolean;
  units?: ReadonlyArray<unknown>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): UnitGroupDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    inTotalScore: row.inTotalScore,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    ...(row.units ? { unitCount: row.units.length } : {}),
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
