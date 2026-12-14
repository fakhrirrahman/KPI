import { z } from "zod";

export const UNIT_LEVELS = ["L1", "L2", "SUPPORTING"] as const;

export const createUnitPayloadSchema = z.object({
  unitGroupId: z.number().int().positive("UnitGroup wajib dipilih."),
  code: z
    .string()
    .trim()
    .min(2, "Kode unit minimal 2 karakter.")
    .max(50, "Kode unit maksimal 50 karakter."),
  name: z
    .string()
    .trim()
    .min(2, "Nama unit minimal 2 karakter.")
    .max(100, "Nama unit maksimal 100 karakter."),
  level: z.enum(UNIT_LEVELS).default("L2"),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateUnitPayloadSchema = z
  .object({
    unitGroupId: z.number().int().positive().optional(),
    code: z.string().trim().min(2).max(50).optional(),
    name: z.string().trim().min(2).max(100).optional(),
    level: z.enum(UNIT_LEVELS).optional(),
    sortOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export type CreateUnitPayload = z.infer<typeof createUnitPayloadSchema>;
export type UpdateUnitPayload = z.infer<typeof updateUnitPayloadSchema>;

export interface UnitDto {
  id: number;
  unitGroupId: number;
  unitGroup?: {
    id: number;
    code: string;
    name: string;
    inTotalScore: boolean;
  } | null;
  code: string;
  name: string;
  level: string;
  sortOrder: number;
  isActive: boolean;
  kpiCount?: number;
  createdAt: string;
  updatedAt: string;
}

export function toUnitDto(row: {
  id: number;
  unitGroupId: number;
  code: string;
  name: string;
  level: string;
  sortOrder: number;
  isActive: boolean;
  unitGroup?: {
    id: number;
    code: string;
    name: string;
    inTotalScore: boolean;
  } | null;
  kpiDefinitions?: ReadonlyArray<unknown>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): UnitDto {
  return {
    id: row.id,
    unitGroupId: row.unitGroupId,
    ...(row.unitGroup !== undefined
      ? {
          unitGroup: row.unitGroup
            ? {
                id: row.unitGroup.id,
                code: row.unitGroup.code,
                name: row.unitGroup.name,
                inTotalScore: row.unitGroup.inTotalScore,
              }
            : null,
        }
      : {}),
    code: row.code,
    name: row.name,
    level: row.level,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    ...(row.kpiDefinitions ? { kpiCount: row.kpiDefinitions.length } : {}),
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
