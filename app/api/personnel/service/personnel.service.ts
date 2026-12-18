import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toPersonnelDto,
  type CreatePersonnelPayload,
  type ImportPersonnelPayload,
  type PersonnelDto,
  type UpdatePersonnelPayload,
} from "@/app/api/personnel/payload/personnel.payload";
import { personnelRepository } from "@/app/api/personnel/repository/personnel.repository";
import { recordAuditLog, type AuditRequestMeta } from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";
import { resolveCoachingRole } from "@/lib/coaching/rules";

export interface LeaderOptionDto {
  id: number;
  nik: string;
  name: string;
  roleCodes: string[];
}

function filterPersonnelForActor<
  T extends {
    nik: string;
    unitId: number;
    teamLeaderNik: string | null;
    supervisorNik: string | null;
  },
>(rows: readonly T[], actor: UserAccess): T[] {
  const role = resolveCoachingRole(actor);
  if (role === "admin" || role === "qc" || role === "stakeholder") {
    return [...rows];
  }
  const actorNik = actor.nik?.trim();
  const hasScopedUnits = actor.allowedUnitIds.length > 0;

  if (role === "supervisor") {
    return rows.filter(
      (p) =>
        (actorNik &&
          (p.supervisorNik === actorNik || p.teamLeaderNik === actorNik)) ||
        (hasScopedUnits && actor.allowedUnitIds.includes(p.unitId))
    );
  }
  if (role === "tl") {
    return rows.filter(
      (p) =>
        (actorNik && p.teamLeaderNik === actorNik) ||
        (hasScopedUnits && actor.allowedUnitIds.includes(p.unitId))
    );
  }
  if (role === "personel") {
    if (!actorNik) return [];
    return rows.filter((p) => p.nik === actorNik);
  }
  return [];
}

function normalizeOptionalString(val?: string | null): string | null {
  const trimmed = (val ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const personnelService = {
  async list(
    actor: UserAccess,
    filters?: { unitId?: number; search?: string }
  ): Promise<PersonnelDto[]> {
    const all = await personnelRepository.findAllWithRelations();
    let scoped = filterPersonnelForActor(all, actor);

    if (filters?.unitId !== undefined) {
      scoped = scoped.filter((p) => p.unitId === filters.unitId);
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      scoped = scoped.filter(
        (p) =>
          p.nik.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.position ?? "").toLowerCase().includes(q) ||
          (p.unit?.name ?? "").toLowerCase().includes(q)
      );
    }

    return scoped.map(toPersonnelDto);
  },

  async listLeaders(): Promise<LeaderOptionDto[]> {
    return personnelRepository.findUsersWithNik();
  },

  async create(
    payload: CreatePersonnelPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<PersonnelDto> {
    const role = resolveCoachingRole(actor);
    if (role !== "admin" && role !== "supervisor" && role !== "tl") {
      throw new ForbiddenError(
        "Hanya Admin, Supervisor, atau Team Leader / Unit Leader yang dapat menambah data anggota."
      );
    }

    const existing = await personnelRepository.findByNik(payload.nik);
    if (existing) {
      throw new ConflictError(`Personel dengan NIK '${payload.nik}' sudah terdaftar.`);
    }

    const unit = await personnelRepository.findUnitById(payload.unitId);
    if (!unit) {
      throw new BadRequestError(`Unit dengan id ${payload.unitId} tidak ditemukan.`);
    }

    if (
      role !== "admin" &&
      actor.allowedUnitIds.length > 0 &&
      !actor.allowedUnitIds.includes(payload.unitId)
    ) {
      throw new ForbiddenError(
        "Kamu hanya dapat menambahkan anggota untuk unit kerja yang kamu pegang."
      );
    }

    const supervisorNik =
      role === "supervisor"
        ? normalizeOptionalString(actor.nik) ??
          normalizeOptionalString(payload.supervisorNik)
        : normalizeOptionalString(payload.supervisorNik);

    const teamLeaderNik =
      role === "tl"
        ? normalizeOptionalString(payload.teamLeaderNik) ??
          normalizeOptionalString(actor.nik)
        : normalizeOptionalString(payload.teamLeaderNik);

    if (
      role === "supervisor" &&
      !actor.nik &&
      actor.allowedUnitIds.length === 0
    ) {
      throw new BadRequestError(
        "Akun Supervisor kamu belum memiliki NIK atau unit kerja. Minta Admin melengkapinya di Manajemen Pengguna."
      );
    }

    const created = await personnelRepository.create({
      nik: payload.nik.trim(),
      name: payload.name.trim(),
      position: normalizeOptionalString(payload.position),
      unitId: payload.unitId,
      teamLeaderNik,
      supervisorNik,
      isActive: payload.isActive,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat data personel yang baru dibuat.");
    }

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "Personnel",
      entityId: created.id,
      unitId: created.unitId,
      newValues: {
        nik: created.nik,
        name: created.name,
        position: created.position,
        unitId: created.unitId,
        teamLeaderNik: created.teamLeaderNik,
        supervisorNik: created.supervisorNik,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.PERSONNEL);
    return toPersonnelDto(created);
  },

  async update(
    id: number,
    payload: UpdatePersonnelPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<PersonnelDto> {
    const role = resolveCoachingRole(actor);
    if (role !== "admin" && role !== "supervisor" && role !== "tl") {
      throw new ForbiddenError(
        "Hanya Admin, Supervisor, atau Team Leader / Unit Leader yang dapat mengubah data anggota."
      );
    }

    const current = await personnelRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Personel dengan id ${id} tidak ditemukan.`);
    }

    const inUnitScope =
      actor.allowedUnitIds.length > 0 &&
      actor.allowedUnitIds.includes(current.unitId);

    if (
      role === "supervisor" &&
      current.supervisorNik !== actor.nik &&
      current.teamLeaderNik !== actor.nik &&
      !inUnitScope
    ) {
      throw new ForbiddenError(
        "Leader hanya dapat mengubah anggota dalam unit kerja atau timnya."
      );
    }
    if (
      role === "tl" &&
      current.teamLeaderNik !== actor.nik &&
      !inUnitScope
    ) {
      throw new ForbiddenError(
        "Leader hanya dapat mengubah anggota dalam tim atau unit kerjanya."
      );
    }

    if (payload.unitId !== undefined) {
      const unit = await personnelRepository.findUnitById(payload.unitId);
      if (!unit) {
        throw new BadRequestError(
          `Unit dengan id ${payload.unitId} tidak ditemukan.`
        );
      }
      if (
        role !== "admin" &&
        actor.allowedUnitIds.length > 0 &&
        !actor.allowedUnitIds.includes(payload.unitId)
      ) {
        throw new ForbiddenError(
          "Tidak dapat memindahkan anggota ke unit kerja di luar cakupan kamu."
        );
      }
    }

    const updated = await personnelRepository.update(id, {
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(payload.position !== undefined
        ? { position: normalizeOptionalString(payload.position) }
        : {}),
      ...(payload.unitId !== undefined ? { unitId: payload.unitId } : {}),
      ...(payload.teamLeaderNik !== undefined
        ? { teamLeaderNik: normalizeOptionalString(payload.teamLeaderNik) }
        : {}),
      ...(payload.supervisorNik !== undefined && role === "admin"
        ? { supervisorNik: normalizeOptionalString(payload.supervisorNik) }
        : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
    });

    if (!updated) {
      throw new NotFoundError(`Personel dengan id ${id} tidak ditemukan.`);
    }

    await recordAuditLog({
      actor,
      action: "UPDATE",
      entityType: "Personnel",
      entityId: updated.id,
      unitId: updated.unitId,
      oldValues: {
        name: current.name,
        position: current.position,
        unitId: current.unitId,
        teamLeaderNik: current.teamLeaderNik,
        supervisorNik: current.supervisorNik,
        isActive: current.isActive,
      },
      newValues: {
        name: updated.name,
        position: updated.position,
        unitId: updated.unitId,
        teamLeaderNik: updated.teamLeaderNik,
        supervisorNik: updated.supervisorNik,
        isActive: updated.isActive,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.PERSONNEL);
    return toPersonnelDto(updated);
  },

  async remove(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<void> {
    const role = resolveCoachingRole(actor);
    if (role !== "admin") {
      throw new ForbiddenError(
        "Hanya Admin atau Super Admin yang dapat menghapus data personel."
      );
    }

    const current = await personnelRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`Personel dengan id ${id} tidak ditemukan.`);
    }

    await personnelRepository.remove(id);

    await recordAuditLog({
      actor,
      action: "DELETE",
      entityType: "Personnel",
      entityId: current.id,
      unitId: current.unitId,
      oldValues: {
        nik: current.nik,
        name: current.name,
        unitId: current.unitId,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.PERSONNEL);
  },

  async importBulk(
    payload: ImportPersonnelPayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<{ created: number; updated: number; skipped: number; errors: string[] }> {
    const role = resolveCoachingRole(actor);
    if (role !== "admin" && role !== "supervisor" && role !== "tl") {
      throw new ForbiddenError(
        "Hanya Admin, Supervisor, atau Team Leader / Unit Leader yang dapat mengimpor data anggota."
      );
    }
    if (
      role === "supervisor" &&
      !actor.nik &&
      actor.allowedUnitIds.length === 0
    ) {
      throw new BadRequestError(
        "Akun Supervisor belum memiliki NIK atau unit kerja sehingga tidak dapat mengimpor anggota."
      );
    }

    const allUnits = await personnelRepository.findAllUnits();
    const units =
      role !== "admin" && actor.allowedUnitIds.length > 0
        ? allUnits.filter((u) => actor.allowedUnitIds.includes(u.id))
        : allUnits;
    const unitById = new Map(units.map((u) => [u.id, u]));
    const unitByKey = new Map<string, (typeof units)[number]>();
    for (const u of units) {
      unitByKey.set(u.code.toLowerCase(), u);
      unitByKey.set(u.name.toLowerCase(), u);
    }
    const defaultUnit = units[0];

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < payload.rows.length; idx++) {
      const row = payload.rows[idx]!;
      const resolvedUnit =
        (row.unitId ? unitById.get(row.unitId) : undefined) ??
        (row.unitCode
          ? unitByKey.get(row.unitCode.trim().toLowerCase())
          : undefined) ??
        defaultUnit;

      if (!resolvedUnit) {
        skipped++;
        errors.push(`Baris ${idx + 1} (${row.nik}): Unit tidak ditemukan atau di luar akses kamu.`);
        continue;
      }

      const supervisorNik =
        role === "supervisor"
          ? normalizeOptionalString(actor.nik) ??
            normalizeOptionalString(row.supervisorNik)
          : normalizeOptionalString(row.supervisorNik);

      const teamLeaderNik =
        role === "tl"
          ? normalizeOptionalString(row.teamLeaderNik) ??
            normalizeOptionalString(actor.nik)
          : normalizeOptionalString(row.teamLeaderNik);

      const existing = await personnelRepository.findByNik(row.nik.trim());
      if (existing) {
        const existingInScope =
          role === "admin" ||
          (actor.allowedUnitIds.length > 0 &&
            actor.allowedUnitIds.includes(existing.unitId)) ||
          (role === "supervisor" && existing.supervisorNik === actor.nik) ||
          (role === "tl" && existing.teamLeaderNik === actor.nik);

        if (!existingInScope) {
          skipped++;
          errors.push(
            `Baris ${idx + 1} (${row.nik}): Anggota berada di luar unit/tim kamu.`
          );
          continue;
        }
        await personnelRepository.update(existing.id, {
          name: row.name.trim(),
          position: normalizeOptionalString(row.position),
          unitId: resolvedUnit.id,
          teamLeaderNik,
          ...(role === "admin" ? { supervisorNik } : {}),
        });
        updated++;
      } else {
        await personnelRepository.create({
          nik: row.nik.trim(),
          name: row.name.trim(),
          position: normalizeOptionalString(row.position),
          unitId: resolvedUnit.id,
          teamLeaderNik,
          supervisorNik,
          isActive: true,
        });
        created++;
      }
    }

    await recordAuditLog({
      actor,
      action: "IMPORT",
      entityType: "Personnel",
      entityId: "bulk",
      newValues: { created, updated, skipped },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.PERSONNEL);
    return { created, updated, skipped, errors: errors.slice(0, 20) };
  },
};
