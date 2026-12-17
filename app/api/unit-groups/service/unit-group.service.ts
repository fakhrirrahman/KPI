import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toUnitGroupDto,
  type CreateUnitGroupPayload,
  type UnitGroupDto,
  type UpdateUnitGroupPayload,
} from "@/app/api/unit-groups/payload/unit-group.payload";
import { unitGroupRepository } from "@/app/api/unit-groups/repository/unit-group.repository";
import {
  recordAuditLog,
  type AuditRequestMeta,
} from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";

export const unitGroupService = {
  async list(): Promise<UnitGroupDto[]> {
    const groups = await unitGroupRepository.findAll();
    return groups.map(toUnitGroupDto);
  },

  async getById(id: number): Promise<UnitGroupDto> {
    const group = await unitGroupRepository.findById(id);
    if (!group) {
      throw new NotFoundError(`UnitGroup dengan id ${id} tidak ditemukan.`);
    }
    return toUnitGroupDto(group);
  },

  async create(
    payload: CreateUnitGroupPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<UnitGroupDto> {
    const code = payload.code.toUpperCase();
    const existing = await unitGroupRepository.findByCode(code);
    if (existing) {
      throw new ConflictError(`Kode UnitGroup '${code}' sudah digunakan.`);
    }

    const created = await unitGroupRepository.create({
      ...payload,
      code,
    });

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "UnitGroup",
      entityId: created.id,
      newValues: {
        code: created.code,
        name: created.name,
        inTotalScore: created.inTotalScore,
        sortOrder: created.sortOrder,
        isActive: created.isActive,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.UNIT_GROUPS, CACHE_TAGS.UNITS);
    return toUnitGroupDto(created);
  },

  async update(
    id: number,
    payload: UpdateUnitGroupPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<UnitGroupDto> {
    const current = await unitGroupRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`UnitGroup dengan id ${id} tidak ditemukan.`);
    }

    if (payload.code && payload.code.toUpperCase() !== current.code) {
      const existing = await unitGroupRepository.findByCode(payload.code);
      if (existing) {
        throw new ConflictError(
          `Kode UnitGroup '${payload.code.toUpperCase()}' sudah digunakan.`
        );
      }
    }

    const updated = await unitGroupRepository.update(id, payload);
    if (!updated) {
      throw new NotFoundError(`UnitGroup dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: "UPDATE",
      entityType: "UnitGroup",
      entityId: updated.id,
      oldValues: {
        code: current.code,
        name: current.name,
        inTotalScore: current.inTotalScore,
        sortOrder: current.sortOrder,
        isActive: current.isActive,
      },
      newValues: {
        code: updated.code,
        name: updated.name,
        inTotalScore: updated.inTotalScore,
        sortOrder: updated.sortOrder,
        isActive: updated.isActive,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.UNIT_GROUPS, CACHE_TAGS.UNITS);
    return toUnitGroupDto(updated);
  },

  async remove(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<void> {
    const current = await unitGroupRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`UnitGroup dengan id ${id} tidak ditemukan.`);
    }

    if (current.units.length > 0) {
      throw new BadRequestError(
        "UnitGroup tidak dapat dihapus karena masih memiliki unit di dalamnya."
      );
    }

    await unitGroupRepository.remove(id);

    await recordAuditLog({
      actor,
      action: "DELETE",
      entityType: "UnitGroup",
      entityId: id,
      oldValues: {
        code: current.code,
        name: current.name,
        inTotalScore: current.inTotalScore,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.UNIT_GROUPS, CACHE_TAGS.UNITS);
  },
};
