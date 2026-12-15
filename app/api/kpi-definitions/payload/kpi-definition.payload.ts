import { z } from "zod";
import {
  toScoringTierDto,
  type ScoringSchemeSummaryDto,
} from "@/app/api/scoring-schemes/payload/scoring-scheme.payload";

export const createKpiDefinitionPayloadSchema = z.object({
  unitId: z.number().int().positive("Unit wajib dipilih."),
  scoringSchemeId: z.number().int().positive().optional().nullable(),
  code: z
    .string()
    .trim()
    .min(2, "Kode KPI minimal 2 karakter.")
    .max(60, "Kode KPI maksimal 60 karakter."),
  service: z.string().trim().min(1, "Service wajib diisi.").max(150),
  scope: z.string().trim().min(1, "Scope wajib diisi.").max(150),
  metric: z.string().trim().min(1, "Metric wajib diisi.").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  target: z.string().trim().min(1, "Target wajib diisi.").max(255),
  periodMeasurement: z.string().trim().max(60).optional().nullable(),
  sourceData: z.string().trim().max(200).optional().nullable(),
  weight: z.number().min(0, "Bobot minimal 0.").max(100, "Bobot maksimal 100."),
  scoringCriteria: z.string().trim().max(2000).optional().nullable(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateKpiDefinitionPayloadSchema = z
  .object({
    unitId: z.number().int().positive().optional(),
    scoringSchemeId: z.number().int().positive().optional().nullable(),
    code: z.string().trim().min(2).max(60).optional(),
    service: z.string().trim().min(1).max(150).optional(),
    scope: z.string().trim().min(1).max(150).optional(),
    metric: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    target: z.string().trim().min(1).max(255).optional(),
    periodMeasurement: z.string().trim().max(60).optional().nullable(),
    sourceData: z.string().trim().max(200).optional().nullable(),
    weight: z.number().min(0).max(100).optional(),
    scoringCriteria: z.string().trim().max(2000).optional().nullable(),
    sortOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export const bulkImportKpiDefinitionsPayloadSchema = z.object({
  items: z
    .array(
      z.object({
        unitCode: z.string().trim().min(2).max(50),
        scoringSchemeCode: z.string().trim().max(60).optional().nullable(),
        code: z.string().trim().min(2).max(60),
        service: z.string().trim().min(1).max(150),
        scope: z.string().trim().min(1).max(150),
        metric: z.string().trim().min(1).max(200),
        description: z.string().trim().max(2000).optional().nullable(),
        target: z.string().trim().min(1).max(255),
        periodMeasurement: z.string().trim().max(60).optional().nullable(),
        sourceData: z.string().trim().max(200).optional().nullable(),
        weight: z.number().min(0).max(100),
        scoringCriteria: z.string().trim().max(2000).optional().nullable(),
        sortOrder: z.number().int().min(0).default(0),
        isActive: z.boolean().default(true),
      })
    )
    .min(1, "Minimal 1 baris KPI diperlukan untuk import.")
    .max(500, "Maksimal 500 baris KPI per import."),
});

export type CreateKpiDefinitionPayload = z.infer<
  typeof createKpiDefinitionPayloadSchema
>;
export type UpdateKpiDefinitionPayload = z.infer<
  typeof updateKpiDefinitionPayloadSchema
>;
export type BulkImportKpiDefinitionsPayload = z.infer<
  typeof bulkImportKpiDefinitionsPayloadSchema
>;

export interface KpiDefinitionDto {
  id: number;
  unitId: number;
  scoringSchemeId: number | null;
  unit?: {
    id: number;
    code: string;
    name: string;
    level: string;
    unitGroupId: number;
  } | null;
  scoringScheme?: ScoringSchemeSummaryDto | null;
  code: string;
  service: string;
  scope: string;
  metric: string;
  description: string | null;
  target: string;
  periodMeasurement: string | null;
  sourceData: string | null;
  weight: number;
  scoringCriteria: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export function toKpiDefinitionDto(row: {
  id: number;
  unitId: number;
  scoringSchemeId: number | null;
  code: string;
  service: string;
  scope: string;
  metric: string;
  description: string | null;
  target: string;
  periodMeasurement: string | null;
  sourceData: string | null;
  weight: number;
  scoringCriteria: string | null;
  sortOrder: number;
  isActive: boolean;
  unit?: {
    id: number;
    code: string;
    name: string;
    level: string;
    unitGroupId: number;
  } | null;
  scoringScheme?: {
    id: number;
    code: string;
    name: string;
    description: string | null;
    valueType: string;
    direction: string;
    unitLabel: string | null;
    isActive: boolean;
    tiers?: Array<{
      id: number;
      scoringSchemeId: number;
      label: string;
      operator: string;
      minValue: number | null;
      maxValue: number | null;
      matchText: string | null;
      scoreRatio: number;
      achievementStatus: string;
      sortOrder: number;
    }>;
  } | null;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): KpiDefinitionDto {
  return {
    id: row.id,
    unitId: row.unitId,
    scoringSchemeId: row.scoringSchemeId,
    ...(row.unit !== undefined
      ? {
          unit: row.unit
            ? {
                id: row.unit.id,
                code: row.unit.code,
                name: row.unit.name,
                level: row.unit.level,
                unitGroupId: row.unit.unitGroupId,
              }
            : null,
        }
      : {}),
    ...(row.scoringScheme !== undefined
      ? {
          scoringScheme: row.scoringScheme
            ? {
                id: row.scoringScheme.id,
                code: row.scoringScheme.code,
                name: row.scoringScheme.name,
                description: row.scoringScheme.description,
                valueType: row.scoringScheme.valueType,
                direction: row.scoringScheme.direction,
                unitLabel: row.scoringScheme.unitLabel,
                isActive: row.scoringScheme.isActive,
                tiers: (row.scoringScheme.tiers ?? [])
                  .map(toScoringTierDto)
                  .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
              }
            : null,
        }
      : {}),
    code: row.code,
    service: row.service,
    scope: row.scope,
    metric: row.metric,
    description: row.description,
    target: row.target,
    periodMeasurement: row.periodMeasurement,
    sourceData: row.sourceData,
    weight: row.weight,
    scoringCriteria: row.scoringCriteria,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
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
