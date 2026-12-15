import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toScoringSchemeDto,
  type CreateScoringSchemePayload,
  type ScoringSchemeDto,
  type UpdateScoringSchemePayload,
} from "@/app/api/scoring-schemes/payload/scoring-scheme.payload";
import { scoringSchemeRepository } from "@/app/api/scoring-schemes/repository/scoring-scheme.repository";
import { MOCK_SCORING_SCHEMES } from "@/app/api/scoring-schemes/service/scoring-scheme.mock";
import {
  recordAuditLog,
  type AuditRequestMeta,
} from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";

export const scoringSchemeService = {
  async list(filters?: {
    activeOnly?: boolean;
    valueType?: string;
  }): Promise<ScoringSchemeDto[]> {
    const all = await scoringSchemeRepository.findAll();
    const filtered = all.filter((item) => {
      if (filters?.activeOnly && !item.isActive) return false;
      if (filters?.valueType && item.valueType !== filters.valueType) {
        return false;
      }
      return true;
    });
    return filtered.map(toScoringSchemeDto);
  },

  async listWithFallback(filters?: {
    activeOnly?: boolean;
    valueType?: string;
  }): Promise<{ items: ScoringSchemeDto[]; isMockData: boolean }> {
    try {
      const dbItems = await scoringSchemeService.list(filters);
      if (dbItems.length > 0) {
        return { items: dbItems, isMockData: false };
      }
    } catch {
      // Fallback gracefully to mock data when table has not been migrated or DB is unreachable
    }

    const filteredMock = MOCK_SCORING_SCHEMES.filter((item) => {
      if (filters?.activeOnly && !item.isActive) return false;
      if (filters?.valueType && item.valueType !== filters.valueType) {
        return false;
      }
      return true;
    });

    return { items: filteredMock, isMockData: true };
  },

  async getById(id: number): Promise<ScoringSchemeDto> {
    const scheme = await scoringSchemeRepository.findById(id);
    if (!scheme) {
      throw new NotFoundError(
        `Master Scoring dengan id ${id} tidak ditemukan.`
      );
    }
    return toScoringSchemeDto(scheme);
  },

  async create(
    payload: CreateScoringSchemePayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<ScoringSchemeDto> {
    const code = payload.code.toUpperCase();
    const existing = await scoringSchemeRepository.findByCode(code);
    if (existing) {
      throw new ConflictError(`Kode Master Scoring '${code}' sudah terdaftar.`);
    }

    const created = await scoringSchemeRepository.create({
      code,
      name: payload.name,
      description: payload.description ?? null,
      valueType: payload.valueType,
      direction: payload.direction,
      unitLabel: payload.unitLabel ?? null,
      isActive: payload.isActive,
      sortOrder: payload.sortOrder,
      tiers: payload.tiers,
    });

    if (!created) {
      throw new NotFoundError(
        "Gagal memuat data Master Scoring yang baru dibuat."
      );
    }

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "ScoringScheme",
      entityId: created.id,
      newValues: {
        code: created.code,
        name: created.name,
        valueType: created.valueType,
        direction: created.direction,
        tierCount: payload.tiers.length,
        isActive: created.isActive,
      },
      meta,
    });

    return toScoringSchemeDto(created);
  },

  async update(
    id: number,
    payload: UpdateScoringSchemePayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<ScoringSchemeDto> {
    const current = await scoringSchemeRepository.findById(id);
    if (!current) {
      throw new NotFoundError(
        `Master Scoring dengan id ${id} tidak ditemukan.`
      );
    }

    if (payload.code && payload.code.toUpperCase() !== current.code) {
      const existing = await scoringSchemeRepository.findByCode(payload.code);
      if (existing) {
        throw new ConflictError(
          `Kode Master Scoring '${payload.code.toUpperCase()}' sudah terdaftar.`
        );
      }
    }

    const updated = await scoringSchemeRepository.update(id, payload);
    if (!updated) {
      throw new NotFoundError(
        `Master Scoring dengan id ${id} tidak ditemukan.`
      );
    }

    await recordAuditLog({
      actor,
      action: "UPDATE",
      entityType: "ScoringScheme",
      entityId: updated.id,
      oldValues: {
        code: current.code,
        name: current.name,
        valueType: current.valueType,
        direction: current.direction,
        isActive: current.isActive,
        tierCount: current.tiers?.length ?? 0,
      },
      newValues: {
        code: updated.code,
        name: updated.name,
        valueType: updated.valueType,
        direction: updated.direction,
        isActive: updated.isActive,
        tierCount: updated.tiers?.length ?? 0,
      },
      meta,
    });

    return toScoringSchemeDto(updated);
  },

  async remove(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<void> {
    const current = await scoringSchemeRepository.findById(id);
    if (!current) {
      throw new NotFoundError(
        `Master Scoring dengan id ${id} tidak ditemukan.`
      );
    }

    const linkedCount = current.kpiDefinitions?.length ?? 0;
    if (linkedCount > 0) {
      throw new BadRequestError(
        `Master Scoring '${current.code}' masih digunakan oleh ${linkedCount} Master KPI. Lepaskan relasinya terlebih dahulu atau nonaktifkan skema ini.`
      );
    }

    await scoringSchemeRepository.remove(id);

    await recordAuditLog({
      actor,
      action: "DELETE",
      entityType: "ScoringScheme",
      entityId: id,
      oldValues: {
        code: current.code,
        name: current.name,
        valueType: current.valueType,
      },
      meta,
    });
  },
};
