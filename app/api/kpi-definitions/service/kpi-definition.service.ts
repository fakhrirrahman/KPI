import { requireApiUnitAccess } from "@/app/api/_http/auth";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toKpiDefinitionDto,
  type BulkImportKpiDefinitionsPayload,
  type CreateKpiDefinitionPayload,
  type KpiDefinitionDto,
  type UpdateKpiDefinitionPayload,
} from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
import { kpiDefinitionRepository } from "@/app/api/kpi-definitions/repository/kpi-definition.repository";
import {
  recordAuditLog,
  type AuditRequestMeta,
} from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";

export const kpiDefinitionService = {
  async list(
    actor: UserAccess,
    filters?: { unitId?: number; activeOnly?: boolean }
  ): Promise<KpiDefinitionDto[]> {
    if (filters?.unitId !== undefined) {
      requireApiUnitAccess(actor, filters.unitId);
    }

    const all = await kpiDefinitionRepository.findAll();

    const scoped = actor.hasAllUnitsAccess
      ? all
      : all.filter((item) => actor.allowedUnitIds.includes(item.unitId));

    const filtered = scoped.filter((item) => {
      if (filters?.unitId !== undefined && item.unitId !== filters.unitId) {
        return false;
      }
      if (filters?.activeOnly && !item.isActive) {
        return false;
      }
      return true;
    });

    return filtered.map(toKpiDefinitionDto);
  },

  async getById(id: number, actor: UserAccess): Promise<KpiDefinitionDto> {
    const def = await kpiDefinitionRepository.findById(id);
    if (!def) {
      throw new NotFoundError(`Master KPI dengan id ${id} tidak ditemukan.`);
    }

    requireApiUnitAccess(actor, def.unitId);
    return toKpiDefinitionDto(def);
  },

  async create(
    payload: CreateKpiDefinitionPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<KpiDefinitionDto> {
    const unit = await kpiDefinitionRepository.findUnitById(payload.unitId);
    if (!unit) {
      throw new BadRequestError(
        `Unit dengan id ${payload.unitId} tidak ditemukan.`
      );
    }

    const code = payload.code.toUpperCase();
    const existing = await kpiDefinitionRepository.findByCode(code);
    if (existing) {
      throw new ConflictError(`Kode KPI '${code}' sudah terdaftar.`);
    }

    const created = await kpiDefinitionRepository.create({
      unitId: payload.unitId,
      code,
      service: payload.service,
      scope: payload.scope,
      metric: payload.metric,
      description: payload.description ?? null,
      target: payload.target,
      weight: payload.weight,
      scoringCriteria: payload.scoringCriteria ?? null,
      sortOrder: payload.sortOrder,
      isActive: payload.isActive,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat data master KPI yang baru dibuat.");
    }

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "KpiDefinition",
      entityId: created.id,
      unitId: created.unitId,
      newValues: {
        code: created.code,
        unitId: created.unitId,
        service: created.service,
        scope: created.scope,
        metric: created.metric,
        target: created.target,
        weight: created.weight,
        isActive: created.isActive,
      },
      meta,
    });

    return toKpiDefinitionDto(created);
  },

  async update(
    id: number,
    payload: UpdateKpiDefinitionPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<KpiDefinitionDto> {
    const current = await kpiDefinitionRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Master KPI dengan id ${id} tidak ditemukan.`);
    }

    if (payload.unitId !== undefined) {
      const unit = await kpiDefinitionRepository.findUnitById(payload.unitId);
      if (!unit) {
        throw new BadRequestError(
          `Unit dengan id ${payload.unitId} tidak ditemukan.`
        );
      }
    }

    if (payload.code && payload.code.toUpperCase() !== current.code) {
      const existing = await kpiDefinitionRepository.findByCode(payload.code);
      if (existing) {
        throw new ConflictError(
          `Kode KPI '${payload.code.toUpperCase()}' sudah terdaftar.`
        );
      }
    }

    const updated = await kpiDefinitionRepository.update(id, payload);
    if (!updated) {
      throw new NotFoundError(`Master KPI dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: "UPDATE",
      entityType: "KpiDefinition",
      entityId: updated.id,
      unitId: updated.unitId,
      oldValues: {
        code: current.code,
        unitId: current.unitId,
        service: current.service,
        scope: current.scope,
        metric: current.metric,
        target: current.target,
        weight: current.weight,
        scoringCriteria: current.scoringCriteria,
        isActive: current.isActive,
      },
      newValues: {
        code: updated.code,
        unitId: updated.unitId,
        service: updated.service,
        scope: updated.scope,
        metric: updated.metric,
        target: updated.target,
        weight: updated.weight,
        scoringCriteria: updated.scoringCriteria,
        isActive: updated.isActive,
      },
      meta,
    });

    return toKpiDefinitionDto(updated);
  },

  async bulkImport(
    payload: BulkImportKpiDefinitionsPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<{ created: number; updated: number; total: number }> {
    const units = await kpiDefinitionRepository.findAllUnits();
    const unitByCode = new Map(units.map((u) => [u.code.toUpperCase(), u]));

    // Validate all unitCodes upfront before mutating
    const missingUnitCodes = new Set<string>();
    for (const item of payload.items) {
      const unitCode = item.unitCode.toUpperCase();
      if (!unitByCode.has(unitCode)) {
        missingUnitCodes.add(unitCode);
      }
    }

    if (missingUnitCodes.size > 0) {
      throw new BadRequestError(
        `Kode unit tidak ditemukan: ${Array.from(missingUnitCodes).join(", ")}`
      );
    }

    let createdCount = 0;
    let updatedCount = 0;

    for (const item of payload.items) {
      const unit = unitByCode.get(item.unitCode.toUpperCase())!;
      const code = item.code.toUpperCase();
      const existing = await kpiDefinitionRepository.findByCode(code);

      if (existing) {
        await kpiDefinitionRepository.update(existing.id, {
          unitId: unit.id,
          service: item.service,
          scope: item.scope,
          metric: item.metric,
          description: item.description ?? null,
          target: item.target,
          weight: item.weight,
          scoringCriteria: item.scoringCriteria ?? null,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
        });
        updatedCount++;
      } else {
        await kpiDefinitionRepository.create({
          unitId: unit.id,
          code,
          service: item.service,
          scope: item.scope,
          metric: item.metric,
          description: item.description ?? null,
          target: item.target,
          weight: item.weight,
          scoringCriteria: item.scoringCriteria ?? null,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
        });
        createdCount++;
      }
    }

    await recordAuditLog({
      actor,
      action: "IMPORT",
      entityType: "KpiDefinition",
      entityId: "bulk",
      newValues: {
        created: createdCount,
        updated: updatedCount,
        total: payload.items.length,
      },
      meta,
    });

    return {
      created: createdCount,
      updated: updatedCount,
      total: payload.items.length,
    };
  },

  async remove(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<void> {
    const current = await kpiDefinitionRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Master KPI dengan id ${id} tidak ditemukan.`);
    }

    await kpiDefinitionRepository.remove(id);

    await recordAuditLog({
      actor,
      action: "DELETE",
      entityType: "KpiDefinition",
      entityId: id,
      unitId: current.unitId,
      oldValues: {
        code: current.code,
        unitId: current.unitId,
        metric: current.metric,
        weight: current.weight,
      },
      meta,
    });
  },
};
