import { requireApiUnitAccess } from "@/app/api/_http/auth";
import { BadRequestError, NotFoundError } from "@/app/api/_http/errors";
import {
  toKpiEntryDto,
  type CheckKpiEntryPayload,
  type KpiEntryDto,
  type UpdateKpiEntryPayload,
  type UpsertKpiEntryPayload,
} from "@/app/api/kpi-entries/payload/kpi-entry.payload";
import { kpiEntryRepository } from "@/app/api/kpi-entries/repository/kpi-entry.repository";
import { notificationService } from "@/app/api/notifications/service/notification.service";
import {
  recordAuditLog,
  type AuditRequestMeta,
} from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";
import { buildScoringSnapshot } from "@/lib/kpi/scoring";

function assertPeriodOpen(period: { status: string; label: string }) {
  if (period.status !== "OPEN") {
    throw new BadRequestError(
      `Periode '${period.label}' berstatus ${period.status} sehingga isian KPI tidak dapat diubah.`
    );
  }
}

export const kpiEntryService = {
  async list(
    actor: UserAccess,
    filters?: { periodId?: number; unitId?: number }
  ): Promise<KpiEntryDto[]> {
    if (filters?.unitId !== undefined) {
      requireApiUnitAccess(actor, filters.unitId);
    }

    const rows = await kpiEntryRepository.findAll(filters?.periodId);

    const filtered = rows.filter((entry) => {
      const unitId = entry.kpiDefinition?.unitId;
      if (unitId === undefined) return false;

      if (!actor.hasAllUnitsAccess && !actor.allowedUnitIds.includes(unitId)) {
        return false;
      }

      if (filters?.unitId !== undefined && unitId !== filters.unitId) {
        return false;
      }

      return true;
    });

    return filtered.map(toKpiEntryDto);
  },

  async getById(id: number, actor: UserAccess): Promise<KpiEntryDto> {
    const entry = await kpiEntryRepository.findById(id);
    if (!entry || !entry.kpiDefinition) {
      throw new NotFoundError(`Isian KPI dengan id ${id} tidak ditemukan.`);
    }

    requireApiUnitAccess(actor, entry.kpiDefinition.unitId);
    return toKpiEntryDto(entry);
  },

  async upsert(
    payload: UpsertKpiEntryPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<{ entry: KpiEntryDto; isCreated: boolean }> {
    const [definition, period] = await Promise.all([
      kpiEntryRepository.findDefinitionById(payload.kpiDefinitionId),
      kpiEntryRepository.findPeriodById(payload.periodId),
    ]);

    if (!definition) {
      throw new BadRequestError(
        `Master KPI dengan id ${payload.kpiDefinitionId} tidak ditemukan.`
      );
    }
    if (!definition.isActive) {
      throw new BadRequestError(
        `Master KPI '${definition.code}' sedang nonaktif.`
      );
    }
    if (!period) {
      throw new BadRequestError(
        `Periode dengan id ${payload.periodId} tidak ditemukan.`
      );
    }

    requireApiUnitAccess(actor, definition.unitId);
    assertPeriodOpen(period);

    const scoringSnapshot = definition.scoringScheme
      ? buildScoringSnapshot(
          {
            id: definition.scoringScheme.id,
            code: definition.scoringScheme.code,
            name: definition.scoringScheme.name,
            valueType: definition.scoringScheme.valueType,
            direction: definition.scoringScheme.direction,
            unitLabel: definition.scoringScheme.unitLabel,
            tiers: definition.scoringScheme.tiers ?? [],
          },
          payload.actualValue,
          definition.weight
        )
      : null;

    const existing = await kpiEntryRepository.findByDefinitionAndPeriod(
      payload.kpiDefinitionId,
      payload.periodId
    );

    if (existing) {
      const updated = await kpiEntryRepository.update(existing.id, {
        actualValue: payload.actualValue ?? null,
        score: payload.score,
        weightSnapshot: definition.weight,
        scoringSnapshot,
        achievementStatus: payload.achievementStatus,
        remark: payload.remark ?? null,
        status: payload.status,
        isChecked: false,
        checkedById: null,
        checkedAt: null,
        updatedById: actor.userId,
      });

      if (!updated) {
        throw new NotFoundError("Gagal memperbarui isian KPI.");
      }

      await recordAuditLog({
        actor,
        action: "UPDATE",
        entityType: "KpiEntry",
        entityId: updated.id,
        unitId: definition.unitId,
        periodId: period.id,
        oldValues: {
          actualValue: existing.actualValue,
          score: existing.score,
          achievementStatus: existing.achievementStatus,
          remark: existing.remark,
          status: existing.status,
          isChecked: existing.isChecked,
        },
        newValues: {
          actualValue: updated.actualValue,
          score: updated.score,
          achievementStatus: updated.achievementStatus,
          remark: updated.remark,
          status: updated.status,
          isChecked: updated.isChecked,
        },
        reason: payload.reason ?? null,
        meta,
      });

      invalidateCacheTags(CACHE_TAGS.KPI_ENTRIES);
      if (updated.status === "SUBMITTED") {
        const actorLabel = actor.name ?? actor.email;
        await notificationService.notifyKpiVerifiers({
          excludeUserId: actor.userId,
          type: "KPI_SUBMITTED",
          severity: "INFO",
          title: "Realisasi KPI Siap Diverifikasi",
          message: `${actorLabel} memperbarui & mengirim ${definition.code} periode ${period.label} (skor ${updated.score}).`,
          href: "/kpi/entries",
          entityType: "KpiEntry",
          entityId: updated.id,
          actorName: actorLabel,
        });
      }
      return { entry: toKpiEntryDto(updated), isCreated: false };
    }

    const created = await kpiEntryRepository.create({
      kpiDefinitionId: definition.id,
      periodId: period.id,
      actualValue: payload.actualValue ?? null,
      score: payload.score,
      weightSnapshot: definition.weight,
      scoringSnapshot,
      achievementStatus: payload.achievementStatus,
      remark: payload.remark ?? null,
      status: payload.status,
      createdById: actor.userId,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat isian KPI yang baru dibuat.");
    }

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "KpiEntry",
      entityId: created.id,
      unitId: definition.unitId,
      periodId: period.id,
      newValues: {
        kpiDefinitionId: created.kpiDefinitionId,
        periodId: created.periodId,
        actualValue: created.actualValue,
        score: created.score,
        weightSnapshot: created.weightSnapshot,
        achievementStatus: created.achievementStatus,
        remark: created.remark,
        status: created.status,
      },
      reason: payload.reason ?? null,
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.KPI_ENTRIES);
    if (created.status === "SUBMITTED") {
      const actorLabel = actor.name ?? actor.email;
      await notificationService.notifyKpiVerifiers({
        excludeUserId: actor.userId,
        type: "KPI_SUBMITTED",
        severity: "INFO",
        title: "Realisasi KPI Siap Diverifikasi",
        message: `${actorLabel} mengirim realisasi ${definition.code} periode ${period.label} (skor ${created.score}).`,
        href: "/kpi/entries",
        entityType: "KpiEntry",
        entityId: created.id,
        actorName: actorLabel,
      });
    }
    return { entry: toKpiEntryDto(created), isCreated: true };
  },

  async update(
    id: number,
    payload: UpdateKpiEntryPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<KpiEntryDto> {
    const current = await kpiEntryRepository.findById(id);
    if (!current || !current.kpiDefinition || !current.period) {
      throw new NotFoundError(`Isian KPI dengan id ${id} tidak ditemukan.`);
    }

    requireApiUnitAccess(actor, current.kpiDefinition.unitId);
    assertPeriodOpen(current.period);

    const updated = await kpiEntryRepository.update(id, {
      actualValue: payload.actualValue,
      score: payload.score,
      achievementStatus: payload.achievementStatus,
      remark: payload.remark,
      status: payload.status,
      isChecked: false,
      checkedById: null,
      checkedAt: null,
      updatedById: actor.userId,
    });

    if (!updated) {
      throw new NotFoundError(`Isian KPI dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: "UPDATE",
      entityType: "KpiEntry",
      entityId: updated.id,
      unitId: current.kpiDefinition.unitId,
      periodId: current.periodId,
      oldValues: {
        actualValue: current.actualValue,
        score: current.score,
        achievementStatus: current.achievementStatus,
        remark: current.remark,
        status: current.status,
        isChecked: current.isChecked,
      },
      newValues: {
        actualValue: updated.actualValue,
        score: updated.score,
        achievementStatus: updated.achievementStatus,
        remark: updated.remark,
        status: updated.status,
        isChecked: updated.isChecked,
      },
      reason: payload.reason ?? null,
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.KPI_ENTRIES);
    if (updated.status === "SUBMITTED") {
      const actorLabel = actor.name ?? actor.email;
      await notificationService.notifyKpiVerifiers({
        excludeUserId: actor.userId,
        type: "KPI_SUBMITTED",
        severity: "INFO",
        title: "Realisasi KPI Siap Diverifikasi",
        message: `${actorLabel} mengirim realisasi ${current.kpiDefinition.code} periode ${current.period.label} (skor ${updated.score}).`,
        href: "/kpi/entries",
        entityType: "KpiEntry",
        entityId: updated.id,
        actorName: actorLabel,
      });
    }
    return toKpiEntryDto(updated);
  },

  async check(
    id: number,
    payload: CheckKpiEntryPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<KpiEntryDto> {
    const current = await kpiEntryRepository.findById(id);
    if (!current || !current.kpiDefinition || !current.period) {
      throw new NotFoundError(`Isian KPI dengan id ${id} tidak ditemukan.`);
    }

    if (current.period.status === "CLOSED") {
      throw new BadRequestError(
        `Periode '${current.period.label}' sudah CLOSED dan tidak dapat diubah lagi.`
      );
    }

    const nextStatus = payload.isChecked ? "CHECKED" : "REVISION";
    const updated = await kpiEntryRepository.update(id, {
      isChecked: payload.isChecked,
      status: nextStatus,
      reviewNote: payload.reviewNote ?? null,
      checkedById: payload.isChecked ? actor.userId : null,
      checkedAt: payload.isChecked ? new Date() : null,
      updatedById: actor.userId,
    });

    if (!updated) {
      throw new NotFoundError(`Isian KPI dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: payload.isChecked ? "CHECK" : "REVISION",
      entityType: "KpiEntry",
      entityId: updated.id,
      unitId: current.kpiDefinition.unitId,
      periodId: current.periodId,
      oldValues: {
        isChecked: current.isChecked,
        status: current.status,
        reviewNote: current.reviewNote,
      },
      newValues: {
        isChecked: updated.isChecked,
        status: updated.status,
        reviewNote: updated.reviewNote,
      },
      reason: payload.reason ?? payload.reviewNote ?? null,
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.KPI_ENTRIES);
    const actorLabel = actor.name ?? actor.email;
    const extraRecipients = [current.createdById];
    if (current.updatedById) extraRecipients.push(current.updatedById);
    await notificationService.notifyUnitLeaders(
      current.kpiDefinition.unitId,
      {
        excludeUserId: actor.userId,
        type: payload.isChecked ? "KPI_CHECKED" : "KPI_REVISION",
        severity: payload.isChecked ? "SUCCESS" : "WARNING",
        title: payload.isChecked
          ? "Realisasi KPI Terverifikasi"
          : "Revisi Realisasi KPI Diperlukan",
        message: payload.isChecked
          ? `${actorLabel} memverifikasi realisasi ${current.kpiDefinition.code} periode ${current.period.label}.`
          : `${actorLabel} meminta revisi ${current.kpiDefinition.code} periode ${current.period.label}${payload.reviewNote ? `: "${payload.reviewNote}"` : "."}`,
        href: "/kpi/entries",
        entityType: "KpiEntry",
        entityId: updated.id,
        actorName: actorLabel,
      },
      extraRecipients
    );
    return toKpiEntryDto(updated);
  },

  async remove(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<void> {
    const current = await kpiEntryRepository.findById(id);
    if (!current || !current.kpiDefinition || !current.period) {
      throw new NotFoundError(`Isian KPI dengan id ${id} tidak ditemukan.`);
    }

    assertPeriodOpen(current.period);
    await kpiEntryRepository.remove(id);
    invalidateCacheTags(CACHE_TAGS.KPI_ENTRIES);

    await recordAuditLog({
      actor,
      action: "DELETE",
      entityType: "KpiEntry",
      entityId: id,
      unitId: current.kpiDefinition.unitId,
      periodId: current.periodId,
      oldValues: {
        kpiDefinitionId: current.kpiDefinitionId,
        actualValue: current.actualValue,
        score: current.score,
        status: current.status,
      },
      meta,
    });
  },
};
