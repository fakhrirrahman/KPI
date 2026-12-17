import { requireApiUnitAccess } from "@/app/api/_http/auth";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toUnitDto,
  type CreateUnitPayload,
  type UnitDto,
  type UpdateUnitPayload,
} from "@/app/api/units/payload/unit.payload";
import { unitRepository } from "@/app/api/units/repository/unit.repository";
import {
  recordAuditLog,
  type AuditRequestMeta,
} from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";

export const unitService = {
  async list(
    actor: UserAccess,
    filters?: { unitGroupId?: number }
  ): Promise<UnitDto[]> {
    const allUnits = await unitRepository.findAll();

    const scoped = actor.hasAllUnitsAccess
      ? allUnits
      : allUnits.filter((u) => actor.allowedUnitIds.includes(u.id));

    const filtered =
      filters?.unitGroupId !== undefined
        ? scoped.filter((u) => u.unitGroupId === filters.unitGroupId)
        : scoped;

    return filtered.map(toUnitDto);
  },

  async getById(id: number, actor: UserAccess): Promise<UnitDto> {
    requireApiUnitAccess(actor, id);
    const unit = await unitRepository.findById(id);
    if (!unit) {
      throw new NotFoundError(`Unit dengan id ${id} tidak ditemukan.`);
    }
    return toUnitDto(unit);
  },

  async create(
    payload: CreateUnitPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<UnitDto> {
    const group = await unitRepository.findUnitGroupById(payload.unitGroupId);
    if (!group) {
      throw new BadRequestError(
        `UnitGroup dengan id ${payload.unitGroupId} tidak ditemukan.`
      );
    }

    const code = payload.code.toUpperCase();
    const existing = await unitRepository.findByCode(code);
    if (existing) {
      throw new ConflictError(`Kode Unit '${code}' sudah digunakan.`);
    }

    const created = await unitRepository.create({
      ...payload,
      code,
    });
    if (!created) {
      throw new NotFoundError("Gagal memuat data unit yang baru dibuat.");
    }

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "Unit",
      entityId: created.id,
      unitId: created.id,
      newValues: {
        unitGroupId: created.unitGroupId,
        code: created.code,
        name: created.name,
        level: created.level,
        sortOrder: created.sortOrder,
        isActive: created.isActive,
      },
      meta,
    });

    invalidateCacheTags(
      CACHE_TAGS.UNITS,
      CACHE_TAGS.UNIT_GROUPS,
      CACHE_TAGS.USER_ACCESS
    );
    return toUnitDto(created);
  },

  async update(
    id: number,
    payload: UpdateUnitPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<UnitDto> {
    const current = await unitRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Unit dengan id ${id} tidak ditemukan.`);
    }

    if (payload.unitGroupId !== undefined) {
      const group = await unitRepository.findUnitGroupById(payload.unitGroupId);
      if (!group) {
        throw new BadRequestError(
          `UnitGroup dengan id ${payload.unitGroupId} tidak ditemukan.`
        );
      }
    }

    if (payload.code && payload.code.toUpperCase() !== current.code) {
      const existing = await unitRepository.findByCode(payload.code);
      if (existing) {
        throw new ConflictError(
          `Kode Unit '${payload.code.toUpperCase()}' sudah digunakan.`
        );
      }
    }

    const updated = await unitRepository.update(id, payload);
    if (!updated) {
      throw new NotFoundError(`Unit dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: "UPDATE",
      entityType: "Unit",
      entityId: updated.id,
      unitId: updated.id,
      oldValues: {
        unitGroupId: current.unitGroupId,
        code: current.code,
        name: current.name,
        level: current.level,
        sortOrder: current.sortOrder,
        isActive: current.isActive,
      },
      newValues: {
        unitGroupId: updated.unitGroupId,
        code: updated.code,
        name: updated.name,
        level: updated.level,
        sortOrder: updated.sortOrder,
        isActive: updated.isActive,
      },
      meta,
    });

    invalidateCacheTags(
      CACHE_TAGS.UNITS,
      CACHE_TAGS.UNIT_GROUPS,
      CACHE_TAGS.USER_ACCESS
    );
    return toUnitDto(updated);
  },

  async remove(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<void> {
    const current = await unitRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Unit dengan id ${id} tidak ditemukan.`);
    }

    if (current.kpiDefinitions.length > 0) {
      throw new BadRequestError(
        "Unit tidak dapat dihapus karena masih memiliki master KPI."
      );
    }

    await unitRepository.remove(id);

    await recordAuditLog({
      actor,
      action: "DELETE",
      entityType: "Unit",
      entityId: id,
      unitId: null,
      oldValues: {
        unitGroupId: current.unitGroupId,
        code: current.code,
        name: current.name,
        level: current.level,
      },
      meta,
    });

    invalidateCacheTags(
      CACHE_TAGS.UNITS,
      CACHE_TAGS.UNIT_GROUPS,
      CACHE_TAGS.USER_ACCESS
    );
  },
};
