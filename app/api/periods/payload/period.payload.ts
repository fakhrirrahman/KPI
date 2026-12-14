import { z } from "zod";

export const PERIOD_STATUSES = ["OPEN", "LOCKED", "CLOSED"] as const;

export const createPeriodPayloadSchema = z.object({
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  label: z.string().trim().min(3).max(60).optional(),
  status: z.enum(PERIOD_STATUSES).default("OPEN"),
});

export const updatePeriodStatusPayloadSchema = z.object({
  status: z.enum(PERIOD_STATUSES),
  reason: z.string().trim().max(255).optional().nullable(),
});

export type CreatePeriodPayload = z.infer<typeof createPeriodPayloadSchema>;
export type UpdatePeriodStatusPayload = z.infer<
  typeof updatePeriodStatusPayloadSchema
>;

export interface PeriodDto {
  id: number;
  year: number;
  month: number;
  label: string;
  status: string;
  lockedAt: string | null;
  lockedById: number | null;
  createdAt: string;
  updatedAt: string;
}

function serializeDate(
  value: Date | { toString(): string } | null | undefined
): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value.toString();
}

export function toPeriodDto(row: {
  id: number;
  year: number;
  month: number;
  label: string;
  status: string;
  lockedAt: Date | { toString(): string } | null;
  lockedById: number | null;
  createdAt: Date | { toString(): string };
  updatedAt: Date | { toString(): string };
}): PeriodDto {
  return {
    id: row.id,
    year: row.year,
    month: row.month,
    label: row.label,
    status: row.status,
    lockedAt: serializeDate(row.lockedAt),
    lockedById: row.lockedById,
    createdAt: serializeDate(row.createdAt) ?? "",
    updatedAt: serializeDate(row.updatedAt) ?? "",
  };
}
