import { z } from "zod";
import { isActiveSanction } from "@/lib/coaching/rules";

export const createPersonnelPayloadSchema = z.object({
  nik: z
    .string()
    .trim()
    .min(2, "NIK minimal 2 karakter.")
    .max(40, "NIK maksimal 40 karakter."),
  name: z
    .string()
    .trim()
    .min(2, "Nama personel minimal 2 karakter.")
    .max(120, "Nama personel maksimal 120 karakter."),
  position: z.string().trim().max(120).optional().nullable(),
  unitId: z.number().int().positive("Unit wajib dipilih."),
  teamLeaderNik: z.string().trim().max(40).optional().nullable(),
  supervisorNik: z.string().trim().max(40).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updatePersonnelPayloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama personel minimal 2 karakter.")
      .max(120, "Nama personel maksimal 120 karakter.")
      .optional(),
    position: z.string().trim().max(120).optional().nullable(),
    unitId: z.number().int().positive().optional(),
    teamLeaderNik: z.string().trim().max(40).optional().nullable(),
    supervisorNik: z.string().trim().max(40).optional().nullable(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field harus diisi untuk pembaruan.",
  });

export const importPersonnelRowSchema = z.object({
  nik: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  position: z.string().trim().max(120).optional().nullable(),
  unitCode: z.string().trim().max(80).optional().nullable(),
  unitId: z.number().int().positive().optional(),
  teamLeaderNik: z.string().trim().max(40).optional().nullable(),
  supervisorNik: z.string().trim().max(40).optional().nullable(),
});

export const importPersonnelPayloadSchema = z.object({
  rows: z
    .array(importPersonnelRowSchema)
    .min(1, "Minimal 1 baris data personel diperlukan.")
    .max(1000, "Maksimal 1000 baris personel per import."),
});

export type CreatePersonnelPayload = z.infer<
  typeof createPersonnelPayloadSchema
>;
export type UpdatePersonnelPayload = z.infer<
  typeof updatePersonnelPayloadSchema
>;
export type ImportPersonnelPayload = z.infer<
  typeof importPersonnelPayloadSchema
>;

export interface PersonnelDto {
  id: number;
  nik: string;
  name: string;
  position: string | null;
  unitId: number;
  unit: {
    id: number;
    code: string;
    name: string;
    level: string;
  } | null;
  teamLeaderNik: string | null;
  supervisorNik: string | null;
  isActive: boolean;
  activeSanctions: string[];
  activeTypes: string[];
  lastCoachingDate: string | null;
  totalCases: number;
  createdAt: string;
  updatedAt: string;
}

export function toPersonnelDto(row: {
  id: number;
  nik: string;
  name: string;
  position: string | null;
  unitId: number;
  teamLeaderNik: string | null;
  supervisorNik: string | null;
  isActive: boolean;
  unit?: {
    id: number;
    code: string;
    name: string;
    level: string;
  } | null;
  coachingCases?: ReadonlyArray<{
    type: string;
    status: string;
    sanctionLabel: string | null;
    expiryDate: string | null;
    eventDate: string;
  }>;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): PersonnelDto {
  const cases = row.coachingCases ?? [];
  const activeCases = cases.filter((c) =>
    isActiveSanction({ status: c.status, expiryDate: c.expiryDate })
  );
  const nonReconCases = cases
    .filter((c) => c.status !== "RECON")
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));

  return {
    id: row.id,
    nik: row.nik,
    name: row.name,
    position: row.position,
    unitId: row.unitId,
    unit: row.unit
      ? {
          id: row.unit.id,
          code: row.unit.code,
          name: row.unit.name,
          level: row.unit.level,
        }
      : null,
    teamLeaderNik: row.teamLeaderNik,
    supervisorNik: row.supervisorNik,
    isActive: row.isActive,
    activeSanctions: activeCases
      .map((c) => c.sanctionLabel || c.type)
      .filter(Boolean),
    activeTypes: activeCases.map((c) => c.type),
    lastCoachingDate: nonReconCases[0]?.eventDate ?? null,
    totalCases: nonReconCases.length,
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
