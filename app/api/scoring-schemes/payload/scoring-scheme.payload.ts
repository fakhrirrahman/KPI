import { z } from "zod";
import {
  SCORING_ACHIEVEMENT_STATUSES,
  SCORING_DIRECTIONS,
  SCORING_OPERATORS,
  SCORING_VALUE_TYPES,
  type ScoringSchemeRule,
  type ScoringTierRule,
} from "@/lib/kpi/scoring";

export const scoringTierInputSchema = z
  .object({
    label: z.string().trim().min(1, "Label tier wajib diisi.").max(120),
    operator: z.enum(SCORING_OPERATORS),
    minValue: z.number().nullable().optional(),
    maxValue: z.number().nullable().optional(),
    matchText: z.string().trim().max(150).nullable().optional(),
    scoreRatio: z
      .number()
      .min(0, "Rasio skor minimal 0.")
      .max(2, "Rasio skor maksimal 2 (200%)."),
    achievementStatus: z
      .enum(SCORING_ACHIEVEMENT_STATUSES)
      .default("ACHIEVED"),
    sortOrder: z.number().int().min(0).default(0),
  })
  .superRefine((tier, ctx) => {
    if (tier.operator === "BETWEEN") {
      if (tier.minValue === null || tier.minValue === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["minValue"],
          message: "Nilai minimum wajib diisi untuk operator rentang.",
        });
      }
      if (tier.maxValue === null || tier.maxValue === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["maxValue"],
          message: "Nilai maksimum wajib diisi untuk operator rentang.",
        });
      }
      if (
        tier.minValue !== null &&
        tier.minValue !== undefined &&
        tier.maxValue !== null &&
        tier.maxValue !== undefined &&
        tier.minValue > tier.maxValue
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["maxValue"],
          message: "Nilai maksimum harus >= nilai minimum.",
        });
      }
    } else if (
      tier.operator === "GTE" ||
      tier.operator === "GT" ||
      tier.operator === "EQ"
    ) {
      if (tier.minValue === null || tier.minValue === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["minValue"],
          message: "Nilai ambang wajib diisi.",
        });
      }
    } else if (tier.operator === "LTE" || tier.operator === "LT") {
      if (tier.maxValue === null || tier.maxValue === undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["maxValue"],
          message: "Nilai batas maksimal wajib diisi.",
        });
      }
    } else if (tier.operator === "OPTION") {
      if (!tier.matchText && !tier.label) {
        ctx.addIssue({
          code: "custom",
          path: ["matchText"],
          message: "Teks pilihan wajib diisi untuk operator pilihan.",
        });
      }
    }
  });

export const createScoringSchemePayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Kode skema minimal 2 karakter.")
    .max(60, "Kode skema maksimal 60 karakter.")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Kode hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung."
    ),
  name: z.string().trim().min(2, "Nama skema minimal 2 karakter.").max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  valueType: z.enum(SCORING_VALUE_TYPES).default("PERCENTAGE"),
  direction: z.enum(SCORING_DIRECTIONS).default("HIGHER_BETTER"),
  unitLabel: z.string().trim().max(30).optional().nullable(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  tiers: z
    .array(scoringTierInputSchema)
    .min(1, "Minimal 1 tier penilaian wajib dibuat.")
    .max(10, "Maksimal 10 tier per skema."),
});

export const updateScoringSchemePayloadSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Za-z0-9_-]+$/)
      .optional(),
    name: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    valueType: z.enum(SCORING_VALUE_TYPES).optional(),
    direction: z.enum(SCORING_DIRECTIONS).optional(),
    unitLabel: z.string().trim().max(30).optional().nullable(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional(),
    tiers: z.array(scoringTierInputSchema).min(1).max(10).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk update.",
  });

export type ScoringTierInput = z.infer<typeof scoringTierInputSchema>;
export type CreateScoringSchemePayload = z.infer<
  typeof createScoringSchemePayloadSchema
>;
export type UpdateScoringSchemePayload = z.infer<
  typeof updateScoringSchemePayloadSchema
>;

export interface ScoringTierDto extends ScoringTierRule {
  id: number;
  scoringSchemeId: number;
}

export interface ScoringSchemeSummaryDto extends ScoringSchemeRule {
  description: string | null;
  isActive: boolean;
  tiers: ScoringTierDto[];
}

export interface ScoringSchemeDto extends ScoringSchemeSummaryDto {
  sortOrder: number;
  kpiCount: number;
  createdAt: string;
  updatedAt: string;
}

export function toScoringTierDto(row: {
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
}): ScoringTierDto {
  return {
    id: row.id,
    scoringSchemeId: row.scoringSchemeId,
    label: row.label,
    operator: row.operator,
    minValue: row.minValue,
    maxValue: row.maxValue,
    matchText: row.matchText,
    scoreRatio: row.scoreRatio,
    achievementStatus: row.achievementStatus,
    sortOrder: row.sortOrder,
  };
}

export function toScoringSchemeDto(row: {
  id: number;
  code: string;
  name: string;
  description: string | null;
  valueType: string;
  direction: string;
  unitLabel: string | null;
  isActive: boolean;
  sortOrder: number;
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
  kpiDefinitions?: Array<{ id: number }>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): ScoringSchemeDto {
  const tiers = (row.tiers ?? [])
    .map(toScoringTierDto)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    valueType: row.valueType,
    direction: row.direction,
    unitLabel: row.unitLabel,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    kpiCount: row.kpiDefinitions ? row.kpiDefinitions.length : 0,
    tiers,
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
