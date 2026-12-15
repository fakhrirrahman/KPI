import { z } from "zod";

export const ACHIEVEMENT_STATUSES = [
  "ACHIEVED",
  "NOT_ACHIEVED",
  "ON_PROGRESS",
  "NA",
] as const;

export const ENTRY_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "CHECKED",
  "REVISION",
] as const;

export const upsertKpiEntryPayloadSchema = z.object({
  kpiDefinitionId: z.number().int().positive("KPI wajib dipilih."),
  periodId: z.number().int().positive("Periode wajib dipilih."),
  actualValue: z.string().trim().max(255).optional().nullable(),
  score: z.number().min(0, "Score minimal 0.").max(1000, "Score tidak valid."),
  achievementStatus: z.enum(ACHIEVEMENT_STATUSES).default("ON_PROGRESS"),
  remark: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(["DRAFT", "SUBMITTED"]).default("SUBMITTED"),
  reason: z.string().trim().max(255).optional().nullable(),
});

export const updateKpiEntryPayloadSchema = z
  .object({
    actualValue: z.string().trim().max(255).optional().nullable(),
    score: z.number().min(0).max(1000).optional(),
    achievementStatus: z.enum(ACHIEVEMENT_STATUSES).optional(),
    remark: z.string().trim().max(2000).optional().nullable(),
    status: z.enum(["DRAFT", "SUBMITTED"]).optional(),
    reason: z.string().trim().max(255).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export const checkKpiEntryPayloadSchema = z.object({
  isChecked: z.boolean(),
  reviewNote: z.string().trim().max(1000).optional().nullable(),
  reason: z.string().trim().max(255).optional().nullable(),
});

export type UpsertKpiEntryPayload = z.infer<typeof upsertKpiEntryPayloadSchema>;
export type UpdateKpiEntryPayload = z.infer<typeof updateKpiEntryPayloadSchema>;
export type CheckKpiEntryPayload = z.infer<typeof checkKpiEntryPayloadSchema>;

export interface KpiEntryDto {
  id: number;
  kpiDefinitionId: number;
  periodId: number;
  unitId: number | null;
  kpiDefinition?: {
    id: number;
    code: string;
    service: string;
    scope: string;
    metric: string;
    target: string;
    weight: number;
    unitId: number;
  } | null;
  period?: {
    id: number;
    year: number;
    month: number;
    label: string;
    status: string;
  } | null;
  actualValue: string | null;
  score: number;
  weightSnapshot: number;
  scoringSnapshot?: unknown;
  achievementStatus: string;
  remark: string | null;
  status: string;
  isChecked: boolean;
  reviewNote: string | null;
  checkedById: number | null;
  checkedAt: string | null;
  createdById: number;
  updatedById: number | null;
  createdAt: string;
  updatedAt: string;
}

function serializeDate(
  value: Date | { toString(): string } | null | undefined
): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value.toString();
}

export function toKpiEntryDto(row: {
  id: number;
  kpiDefinitionId: number;
  periodId: number;
  actualValue: string | null;
  score: number;
  weightSnapshot: number;
  scoringSnapshot?: unknown;
  achievementStatus: string;
  remark: string | null;
  status: string;
  isChecked: boolean;
  reviewNote: string | null;
  checkedById: number | null;
  checkedAt: Date | { toString(): string } | null;
  createdById: number;
  updatedById: number | null;
  kpiDefinition?: {
    id: number;
    code: string;
    service: string;
    scope: string;
    metric: string;
    target: string;
    weight: number;
    unitId: number;
  } | null;
  period?: {
    id: number;
    year: number;
    month: number;
    label: string;
    status: string;
  } | null;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): KpiEntryDto {
  return {
    id: row.id,
    kpiDefinitionId: row.kpiDefinitionId,
    periodId: row.periodId,
    unitId: row.kpiDefinition?.unitId ?? null,
    ...(row.kpiDefinition !== undefined
      ? {
          kpiDefinition: row.kpiDefinition
            ? {
                id: row.kpiDefinition.id,
                code: row.kpiDefinition.code,
                service: row.kpiDefinition.service,
                scope: row.kpiDefinition.scope,
                metric: row.kpiDefinition.metric,
                target: row.kpiDefinition.target,
                weight: row.kpiDefinition.weight,
                unitId: row.kpiDefinition.unitId,
              }
            : null,
        }
      : {}),
    ...(row.period !== undefined
      ? {
          period: row.period
            ? {
                id: row.period.id,
                year: row.period.year,
                month: row.period.month,
                label: row.period.label,
                status: row.period.status,
              }
            : null,
        }
      : {}),
    actualValue: row.actualValue,
    score: row.score,
    weightSnapshot: row.weightSnapshot,
    scoringSnapshot: row.scoringSnapshot ?? null,
    achievementStatus: row.achievementStatus,
    remark: row.remark,
    status: row.status,
    isChecked: row.isChecked,
    reviewNote: row.reviewNote,
    checkedById: row.checkedById,
    checkedAt: serializeDate(row.checkedAt),
    createdById: row.createdById,
    updatedById: row.updatedById,
    createdAt: serializeDate(row.createdAt) ?? "",
    updatedAt: serializeDate(row.updatedAt) ?? "",
  };
}
