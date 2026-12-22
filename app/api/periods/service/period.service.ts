import { ConflictError, NotFoundError } from "@/app/api/_http/errors";
import {
  toPeriodDto,
  type CreatePeriodPayload,
  type PeriodDto,
  type UpdatePeriodStatusPayload,
} from "@/app/api/periods/payload/period.payload";
import { notificationService } from "@/app/api/notifications/service/notification.service";
import { periodRepository } from "@/app/api/periods/repository/period.repository";
import {
  recordAuditLog,
  type AuditRequestMeta,
} from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const periodService = {
  async list(year?: number): Promise<PeriodDto[]> {
    const periods = await periodRepository.findAll(year);
    return periods.map(toPeriodDto);
  },

  async getById(id: number): Promise<PeriodDto> {
    const period = await periodRepository.findById(id);
    if (!period) {
      throw new NotFoundError(`Periode dengan id ${id} tidak ditemukan.`);
    }
    return toPeriodDto(period);
  },

  async create(
    payload: CreatePeriodPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<PeriodDto> {
    const existing = await periodRepository.findByYearMonth(
      payload.year,
      payload.month
    );
    if (existing) {
      throw new ConflictError(
        `Periode ${payload.month}/${payload.year} sudah terdaftar.`
      );
    }

    const label =
      payload.label ||
      `${MONTH_NAMES_ID[payload.month - 1] ?? `Bulan ${payload.month}`} ${payload.year}`;

    const isLocked = payload.status !== "OPEN";
    const created = await periodRepository.create({
      year: payload.year,
      month: payload.month,
      label,
      status: payload.status,
      lockedAt: isLocked ? new Date() : null,
      lockedById: isLocked ? actor.userId : null,
    });

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "Period",
      entityId: created.id,
      periodId: created.id,
      newValues: {
        year: created.year,
        month: created.month,
        label: created.label,
        status: created.status,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.PERIODS);
    return toPeriodDto(created);
  },

  async updateStatus(
    id: number,
    payload: UpdatePeriodStatusPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<PeriodDto> {
    const current = await periodRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Periode dengan id ${id} tidak ditemukan.`);
    }

    const isLocked = payload.status !== "OPEN";
    const updated = await periodRepository.updateStatus(id, {
      status: payload.status,
      lockedAt: isLocked ? new Date() : null,
      lockedById: isLocked ? actor.userId : null,
    });

    if (!updated) {
      throw new NotFoundError(`Periode dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: payload.status === "OPEN" ? "UNLOCK" : "LOCK",
      entityType: "Period",
      entityId: updated.id,
      periodId: updated.id,
      oldValues: { status: current.status },
      newValues: { status: updated.status },
      reason: payload.reason ?? null,
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.PERIODS);
    const actorLabel = actor.name ?? actor.email;
    const statusLabel =
      updated.status === "OPEN"
        ? "Dibuka untuk pengisian"
        : updated.status === "LOCKED"
          ? "Dikunci (tahap verifikasi)"
          : "Ditutup permanen";
    await notificationService.notifyAllLeaders({
      excludeUserId: actor.userId,
      type: "PERIOD_STATUS",
      severity: updated.status === "OPEN" ? "SUCCESS" : "WARNING",
      title: `Status Periode ${updated.label} Diubah`,
      message: `${actorLabel} mengubah status periode ${updated.label} menjadi ${statusLabel}.`,
      href: "/kpi/entries",
      entityType: "Period",
      entityId: updated.id,
      actorName: actorLabel,
    });
    return toPeriodDto(updated);
  },
};
