import { z } from "zod";
import {
  COACHING_TYPES,
  getErrorCodeLabel,
  isActiveSanction,
} from "@/lib/coaching/rules";

const VALID_TYPES = COACHING_TYPES.map((t) => t.key) as [string, ...string[]];

export const createCoachingCasePayloadSchema = z.object({
  mode: z.enum(["INTERNAL", "NC"]).default("INTERNAL"),
  personnelId: z.number().int().positive("Personel wajib dipilih."),
  kpiDefinitionId: z.number().int().positive().optional().nullable(),
  periodId: z.number().int().positive().optional().nullable(),
  source: z.string().trim().min(2).max(80).default("Team Leader"),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal kejadian harus YYYY-MM-DD."),
  type: z.enum(VALID_TYPES).default("Coaching"),
  category: z.string().trim().min(2).max(120),
  errorCode: z.string().trim().min(2).max(20),
  narrative: z
    .string()
    .trim()
    .min(5, "Uraian minimal 5 karakter.")
    .max(4000),
  recommendation: z.string().trim().max(4000).optional().nullable(),
  targetDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Target tanggal harus YYYY-MM-DD.")
    .optional()
    .nullable(),
});

export const validateCoachingCasePayloadSchema = z.object({
  kpiDefinitionId: z.number().int().positive().optional().nullable(),
  periodId: z.number().int().positive().optional().nullable(),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  type: z.enum(VALID_TYPES),
  category: z.string().trim().min(2).max(120),
  errorCode: z.string().trim().min(2).max(20),
  narrative: z.string().trim().min(5).max(4000),
  recommendation: z
    .string()
    .trim()
    .min(3, "Rekomendasi wajib diisi saat validasi.")
    .max(4000),
  targetDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
});

export const commitCoachingCasePayloadSchema = z.object({
  commitment: z
    .string()
    .trim()
    .min(5, "Komitmen perbaikan minimal 5 karakter.")
    .max(4000),
});

export const reconCoachingCasePayloadSchema = z.object({
  reconNote: z
    .string()
    .trim()
    .min(3, "Alasan recon / penolakan wajib diisi.")
    .max(1000),
});

export type CreateCoachingCasePayload = z.infer<
  typeof createCoachingCasePayloadSchema
>;
export type ValidateCoachingCasePayload = z.infer<
  typeof validateCoachingCasePayloadSchema
>;
export type CommitCoachingCasePayload = z.infer<
  typeof commitCoachingCasePayloadSchema
>;
export type ReconCoachingCasePayload = z.infer<
  typeof reconCoachingCasePayloadSchema
>;

export type CoachingEffectiveness = "IMPROVED" | "NOT_IMPROVED" | "PENDING" | "NA";

export interface CoachingCaseDto {
  id: number;
  code: string;
  caseKind: string;
  personnelId: number;
  personnel: {
    id: number;
    nik: string;
    name: string;
    position: string | null;
    unitId: number;
    unitName: string;
    unitLevel: string;
    teamLeaderNik: string | null;
    supervisorNik: string | null;
  };
  kpiDefinitionId: number | null;
  kpi: {
    id: number;
    code: string;
    metric: string;
    target: string;
    unitName: string;
  } | null;
  periodId: number | null;
  periodLabel: string | null;
  source: string;
  eventDate: string;
  type: string;
  category: string;
  errorCode: string;
  errorCodeLabel: string;
  narrative: string;
  recommendation: string | null;
  sanctionLabel: string | null;
  expiryDate: string | null;
  targetDate: string | null;
  commitment: string | null;
  commitmentOnBehalf: boolean;
  commitmentByName: string | null;
  commitmentAt: string | null;
  status: string;
  approverLevel: string | null;
  proposedByName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  reconNote: string | null;
  createdByName: string;
  createdByNik: string | null;
  isActiveSanction: boolean;
  effectiveness: CoachingEffectiveness;
  createdAt: string;
}

export function toCoachingCaseDto(
  row: {
    id: number;
    code: string;
    caseKind: string;
    personnelId: number;
    kpiDefinitionId: number | null;
    periodId: number | null;
    source: string;
    eventDate: string;
    type: string;
    category: string;
    errorCode: string;
    narrative: string;
    recommendation: string | null;
    sanctionLabel: string | null;
    expiryDate: string | null;
    targetDate: string | null;
    commitment: string | null;
    commitmentOnBehalf: boolean;
    commitmentAt: Date | { toString(): string } | null;
    status: string;
    approverLevel: string | null;
    approvedAt: Date | { toString(): string } | null;
    reconNote: string | null;
    createdAt: Date | { toString(): string };
    personnel?: {
      id: number;
      nik: string;
      name: string;
      position: string | null;
      unitId: number;
      teamLeaderNik: string | null;
      supervisorNik: string | null;
      unit?: { name: string; level: string } | null;
    } | null;
    kpiDefinition?: {
      id: number;
      code: string;
      metric: string;
      target: string;
      unit?: { name: string } | null;
    } | null;
    period?: { id: number; label: string } | null;
    createdBy?: { name: string | null; email: string; nik: string | null } | null;
    proposedBy?: { name: string | null; email: string } | null;
    approvedBy?: { name: string | null; email: string } | null;
    commitmentBy?: { name: string | null; email: string } | null;
  },
  effectiveness: CoachingEffectiveness = "NA"
): CoachingCaseDto {
  const toIso = (val: Date | { toString(): string } | null | undefined) => {
    if (!val) return null;
    return val instanceof Date ? val.toISOString() : val.toString();
  };

  return {
    id: row.id,
    code: row.code,
    caseKind: row.caseKind,
    personnelId: row.personnelId,
    personnel: row.personnel
      ? {
          id: row.personnel.id,
          nik: row.personnel.nik,
          name: row.personnel.name,
          position: row.personnel.position,
          unitId: row.personnel.unitId,
          unitName: row.personnel.unit?.name ?? "-",
          unitLevel: row.personnel.unit?.level ?? "-",
          teamLeaderNik: row.personnel.teamLeaderNik,
          supervisorNik: row.personnel.supervisorNik,
        }
      : {
          id: row.personnelId,
          nik: "-",
          name: "-",
          position: null,
          unitId: 0,
          unitName: "-",
          unitLevel: "-",
          teamLeaderNik: null,
          supervisorNik: null,
        },
    kpiDefinitionId: row.kpiDefinitionId,
    kpi: row.kpiDefinition
      ? {
          id: row.kpiDefinition.id,
          code: row.kpiDefinition.code,
          metric: row.kpiDefinition.metric,
          target: row.kpiDefinition.target,
          unitName: row.kpiDefinition.unit?.name ?? "-",
        }
      : null,
    periodId: row.periodId,
    periodLabel: row.period?.label ?? null,
    source: row.source,
    eventDate: row.eventDate,
    type: row.type,
    category: row.category,
    errorCode: row.errorCode,
    errorCodeLabel: getErrorCodeLabel(row.errorCode),
    narrative: row.narrative,
    recommendation: row.recommendation,
    sanctionLabel: row.sanctionLabel,
    expiryDate: row.expiryDate,
    targetDate: row.targetDate,
    commitment: row.commitment,
    commitmentOnBehalf: row.commitmentOnBehalf,
    commitmentByName:
      row.commitmentBy?.name ?? row.commitmentBy?.email ?? null,
    commitmentAt: toIso(row.commitmentAt),
    status: row.status,
    approverLevel: row.approverLevel,
    proposedByName: row.proposedBy?.name ?? row.proposedBy?.email ?? null,
    approvedByName: row.approvedBy?.name ?? row.approvedBy?.email ?? null,
    approvedAt: toIso(row.approvedAt),
    reconNote: row.reconNote,
    createdByName: row.createdBy?.name ?? row.createdBy?.email ?? "-",
    createdByNik: row.createdBy?.nik ?? null,
    isActiveSanction: isActiveSanction({
      status: row.status,
      expiryDate: row.expiryDate,
    }),
    effectiveness,
    createdAt: toIso(row.createdAt) ?? new Date().toISOString(),
  };
}
