import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/app/api/_http/errors";
import {
  toCoachingCaseDto,
  type CoachingCaseDto,
  type CoachingEffectiveness,
  type CommitCoachingCasePayload,
  type CreateCoachingCasePayload,
  type ReconCoachingCasePayload,
  type ValidateCoachingCasePayload,
} from "@/app/api/coaching/payload/coaching.payload";
import { coachingRepository } from "@/app/api/coaching/repository/coaching.repository";
import { notificationService } from "@/app/api/notifications/service/notification.service";
import type { PersonnelDto } from "@/app/api/personnel/payload/personnel.payload";
import {
  personnelService,
  type LeaderOptionDto,
} from "@/app/api/personnel/service/personnel.service";
import { recordAuditLog, type AuditRequestMeta } from "@/lib/audit/logger";
import type { UserAccess } from "@/lib/auth/rbac";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/tags";
import {
  addMonthsIso,
  allowedCoachingTypesForRole,
  approverLevelForType,
  computeSanctionLabel,
  getCoachingTypeRule,
  needsApprovalForType,
  resolveCoachingRole,
  todayIsoDate,
  type CoachingRoleLevel,
} from "@/lib/coaching/rules";
import { roundScore } from "@/lib/kpi/scoring";

export interface CoachingKpiGapRow {
  kpiDefinitionId: number;
  code: string;
  metric: string;
  unitName: string;
  unitLevel: string;
  periodId: number;
  periodLabel: string;
  actualDisplay: string;
  target: string;
  achievementPct: number;
  casesCount: number;
}

export interface CoachingTrendPoint {
  periodKey: string;
  shortLabel: string;
  coaching: number;
  konseling: number;
  batl: number;
  sp: number;
  kpiIndex: number | null;
}

export interface CoachingWorkspaceData {
  actorRole: CoachingRoleLevel;
  actorNik: string | null;
  actorName: string;
  canManagePersonnel: boolean;
  canDeletePersonnel: boolean;
  canCreateCoaching: boolean;
  canCreateNc: boolean;
  canApprove: boolean;
  personnel: PersonnelDto[];
  cases: CoachingCaseDto[];
  kpiGaps: CoachingKpiGapRow[];
  stats: {
    activeCoaching: number;
    activeKonseling: number;
    activeBatl: number;
    activeSp: number;
    waitTl: number;
    waitApproval: number;
    waitCommitment: number;
    closedTotal: number;
    coveragePct: number | null;
    coveredGaps: number;
    totalGaps: number;
    effectivenessPct: number | null;
    effectivenessSample: number;
  };
  monthlyTrend: CoachingTrendPoint[];
  units: Array<{ id: number; code: string; name: string; level: string }>;
  periods: Array<{ id: number; year: number; month: number; label: string }>;
  kpis: Array<{
    id: number;
    code: string;
    metric: string;
    target: string;
    unitId: number;
    unitName: string;
    unitLevel: string;
  }>;
  leaders: LeaderOptionDto[];
}

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

async function generateNextCaseCode(caseKind: "INTERNAL" | "NC"): Promise<string> {
  const prefix = caseKind === "NC" ? "NC" : "PB";
  const existing = await coachingRepository.findAllCaseCodesByPrefix(prefix);
  let maxNum = 0;
  for (const code of existing) {
    const num = Number(code.slice(prefix.length));
    if (Number.isFinite(num) && num > maxNum) {
      maxNum = num;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, "0")}`;
}

function assertPersonnelInScope(
  role: CoachingRoleLevel,
  actor: Pick<UserAccess, "nik" | "allowedUnitIds">,
  personnel: {
    nik: string;
    unitId: number;
    teamLeaderNik: string | null;
    supervisorNik: string | null;
  },
  allowQc = false
) {
  if (role === "admin") return;
  if (allowQc && role === "qc") return;

  const actorNik = actor.nik?.trim() || null;
  const inUnitScope =
    actor.allowedUnitIds.length > 0 &&
    actor.allowedUnitIds.includes(personnel.unitId);

  if (
    role === "supervisor" &&
    ((actorNik &&
      (personnel.supervisorNik === actorNik ||
        personnel.teamLeaderNik === actorNik)) ||
      inUnitScope)
  ) {
    return;
  }
  if (
    role === "tl" &&
    ((actorNik && personnel.teamLeaderNik === actorNik) || inUnitScope)
  ) {
    return;
  }
  if (role === "personel" && actorNik && personnel.nik === actorNik) {
    return;
  }
  throw new ForbiddenError(
    "Anggota ini berada di luar cakupan unit/tim kamu."
  );
}

export const coachingService = {
  async getWorkspaceData(actor: UserAccess): Promise<CoachingWorkspaceData> {
    const actorRole = resolveCoachingRole(actor);
    const [personnel, allCases, entries, definitions, periods, units, leaders] =
      await Promise.all([
        personnelService.list(actor).catch(() => []),
        coachingRepository.findAllCasesWithRelations().catch(() => []),
        coachingRepository.findAllEntries().catch(() => []),
        coachingRepository.findActiveKpiDefinitions().catch(() => []),
        coachingRepository.findAllPeriods().catch(() => []),
        coachingRepository.findActiveUnits().catch(() => []),
        personnelService.listLeaders().catch(() => []),
      ]);

    const scopedPersonnelIds = new Set(personnel.map((p) => p.id));
    const scopedCasesRaw = allCases.filter((c) => {
      if (actorRole === "admin" || actorRole === "stakeholder") return true;
      if (actorRole === "qc") return c.caseKind === "NC";
      if (actorRole === "personel") {
        return (
          scopedPersonnelIds.has(c.personnelId) &&
          c.status !== "WAIT_TL" &&
          c.status !== "WAIT_APPROVAL"
        );
      }
      return scopedPersonnelIds.has(c.personnelId);
    });

    // Build chronological period lookup for effectiveness calculation
    const periodIndexById = new Map<number, number>(
      periods.map((p, idx) => [p.id, idx])
    );
    const entryByDefAndPeriod = new Map<
      string,
      { score: number; weight: number; actualValue: string | null }
    >();
    for (const e of entries) {
      entryByDefAndPeriod.set(`${e.kpiDefinitionId}:${e.periodId}`, {
        score: e.score,
        weight: e.weightSnapshot || e.kpiDefinition?.weight || 0,
        actualValue: e.actualValue,
      });
    }

    function computeCaseEffectiveness(c: {
      kpiDefinitionId: number | null;
      periodId: number | null;
      status: string;
    }): CoachingEffectiveness {
      if (!c.kpiDefinitionId || !c.periodId) return "NA";
      if (c.status === "RECON" || c.status === "WAIT_TL") return "NA";
      if (c.status !== "CLOSED") return "PENDING";

      const pIdx = periodIndexById.get(c.periodId);
      if (pIdx === undefined || pIdx + 1 >= periods.length) return "PENDING";
      const nextPeriod = periods[pIdx + 1]!;

      const e0 = entryByDefAndPeriod.get(`${c.kpiDefinitionId}:${c.periodId}`);
      const e1 = entryByDefAndPeriod.get(`${c.kpiDefinitionId}:${nextPeriod.id}`);
      if (!e1 || e1.weight <= 0) return "PENDING";

      const pct1 = (e1.score / e1.weight) * 100;
      const pct0 = e0 && e0.weight > 0 ? (e0.score / e0.weight) * 100 : null;
      if (pct1 >= 99.5 || (pct0 !== null && pct1 > pct0 + 0.01)) {
        return "IMPROVED";
      }
      return "NOT_IMPROVED";
    }

    const cases = scopedCasesRaw.map((c) =>
      toCoachingCaseDto(c, computeCaseEffectiveness(c))
    );

    // Latest period that has entries (for KPI <-> People linkage)
    const periodIdsWithEntries = new Set(entries.map((e) => e.periodId));
    const latestFilledPeriod =
      [...periods].reverse().find((p) => periodIdsWithEntries.has(p.id)) ??
      periods[periods.length - 1] ??
      null;

    const hasScopedUnits =
      !actor.hasAllUnitsAccess && actor.allowedUnitIds.length > 0;
    const scopedUnits = hasScopedUnits
      ? units.filter((u) => actor.allowedUnitIds.includes(u.id))
      : units;
    const scopedDefinitions = hasScopedUnits
      ? definitions.filter((d) => actor.allowedUnitIds.includes(d.unitId))
      : definitions;
    const scopedUnitIdSet = new Set(scopedUnits.map((u) => u.id));

    const kpiGaps: CoachingKpiGapRow[] = [];
    if (latestFilledPeriod) {
      const latestEntries = entries.filter(
        (e) =>
          e.periodId === latestFilledPeriod.id &&
          e.kpiDefinition &&
          (!hasScopedUnits || scopedUnitIdSet.has(e.kpiDefinition.unitId))
      );
      for (const e of latestEntries) {
        const def = e.kpiDefinition!;
        const w = e.weightSnapshot || def.weight;
        const pct = w > 0 ? roundScore(Math.min(100, (e.score / w) * 100), 1) : 0;
        if (pct >= 99.5) continue;

        const linkedCount = cases.filter(
          (c) =>
            c.kpiDefinitionId === def.id &&
            c.status !== "RECON" &&
            c.periodId === latestFilledPeriod.id
        ).length;

        kpiGaps.push({
          kpiDefinitionId: def.id,
          code: def.code,
          metric: def.metric,
          unitName: def.unit?.name ?? "-",
          unitLevel: def.unit?.level ?? "-",
          periodId: latestFilledPeriod.id,
          periodLabel: latestFilledPeriod.label,
          actualDisplay: e.actualValue?.trim() || `${pct}%`,
          target: def.target,
          achievementPct: pct,
          casesCount: linkedCount,
        });
      }
      kpiGaps.sort((a, b) => a.achievementPct - b.achievementPct);
    }

    // Stats
    const activeCases = cases.filter((c) => c.isActiveSanction);
    const activeCoaching = activeCases.filter(
      (c) => c.type === "Coaching" || c.type === "CFS"
    ).length;
    const activeKonseling = activeCases.filter(
      (c) => c.type === "Konseling"
    ).length;
    const activeBatl = activeCases.filter((c) => c.type === "BATL").length;
    const activeSp = activeCases.filter((c) => c.type.startsWith("SP")).length;

    const coveredGaps = kpiGaps.filter((g) => g.casesCount > 0).length;
    const evaluatedCases = cases.filter(
      (c) => c.effectiveness === "IMPROVED" || c.effectiveness === "NOT_IMPROVED"
    );
    const improvedCases = evaluatedCases.filter(
      (c) => c.effectiveness === "IMPROVED"
    ).length;

    // Monthly trend (last 12 periods)
    const trendPeriods = periods.slice(-12);
    const monthlyTrend: CoachingTrendPoint[] = trendPeriods.map((p) => {
      const ym = `${p.year}-${String(p.month).padStart(2, "0")}`;
      const shortMonth = SHORT_MONTHS_ID[p.month - 1] ?? `B${p.month}`;
      const monthCases = cases.filter(
        (c) => c.status !== "RECON" && c.eventDate.slice(0, 7) === ym
      );

      const pEntries = entries.filter((e) => e.periodId === p.id);
      let sw = 0;
      let se = 0;
      for (const e of pEntries) {
        const w = e.weightSnapshot || e.kpiDefinition?.weight || 0;
        if (w <= 0) continue;
        sw += w;
        se += e.score;
      }

      return {
        periodKey: ym,
        shortLabel: `${shortMonth} ${String(p.year).slice(-2)}`,
        coaching: monthCases.filter(
          (c) => c.type === "Coaching" || c.type === "CFS"
        ).length,
        konseling: monthCases.filter((c) => c.type === "Konseling").length,
        batl: monthCases.filter((c) => c.type === "BATL").length,
        sp: monthCases.filter((c) => c.type.startsWith("SP")).length,
        kpiIndex: sw > 0 ? roundScore(Math.min(100, (se / sw) * 100), 1) : null,
      };
    });

    return {
      actorRole,
      actorNik: actor.nik,
      actorName: actor.name ?? actor.email,
      canManagePersonnel:
        actorRole === "admin" ||
        actorRole === "supervisor" ||
        actorRole === "tl",
      canDeletePersonnel: actorRole === "admin",
      canCreateCoaching:
        actorRole === "admin" ||
        actorRole === "supervisor" ||
        actorRole === "tl",
      canCreateNc:
        actorRole === "admin" ||
        actorRole === "supervisor" ||
        actorRole === "tl" ||
        actorRole === "qc",
      canApprove: actorRole === "admin",
      personnel,
      cases,
      kpiGaps,
      stats: {
        activeCoaching,
        activeKonseling,
        activeBatl,
        activeSp,
        waitTl: cases.filter((c) => c.status === "WAIT_TL").length,
        waitApproval: cases.filter((c) => c.status === "WAIT_APPROVAL").length,
        waitCommitment: cases.filter((c) => c.status === "WAIT_COMMITMENT")
          .length,
        closedTotal: cases.filter((c) => c.status === "CLOSED").length,
        coveragePct:
          kpiGaps.length > 0
            ? Math.round((coveredGaps / kpiGaps.length) * 100)
            : null,
        coveredGaps,
        totalGaps: kpiGaps.length,
        effectivenessPct:
          evaluatedCases.length > 0
            ? Math.round((improvedCases / evaluatedCases.length) * 100)
            : null,
        effectivenessSample: evaluatedCases.length,
      },
      monthlyTrend,
      units: scopedUnits.map((u) => ({
        id: u.id,
        code: u.code,
        name: u.name,
        level: u.level,
      })),
      periods: periods.map((p) => ({
        id: p.id,
        year: p.year,
        month: p.month,
        label: p.label,
      })),
      kpis: scopedDefinitions.map((d) => ({
        id: d.id,
        code: d.code,
        metric: d.metric,
        target: d.target,
        unitId: d.unitId,
        unitName: d.unit?.name ?? "-",
        unitLevel: d.unit?.level ?? "-",
      })),
      leaders,
    };
  },

  async create(
    payload: CreateCoachingCasePayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<CoachingCaseDto> {
    const role = resolveCoachingRole(actor);
    const isNc = payload.mode === "NC";

    if (isNc) {
      if (!["admin", "supervisor", "tl", "qc"].includes(role)) {
        throw new ForbiddenError(
          "Peran kamu tidak memiliki akses input temuan eksternal (NC)."
        );
      }
    } else if (!["admin", "supervisor", "tl"].includes(role)) {
      throw new ForbiddenError(
        "Hanya Team Leader, Supervisor, atau Admin yang dapat membuat pembinaan."
      );
    }

    const person = await coachingRepository.findPersonnelById(
      payload.personnelId
    );
    if (!person) {
      throw new BadRequestError("Personel yang dipilih tidak ditemukan.");
    }

    assertPersonnelInScope(role, actor, person, isNc);

    if (!isNc && actor.nik && person.nik === actor.nik) {
      throw new BadRequestError(
        "Tidak dapat membuat pembinaan untuk diri sendiri."
      );
    }

    const code = await generateNextCaseCode(isNc ? "NC" : "INTERNAL");

    if (isNc) {
      const created = await coachingRepository.create({
        code,
        caseKind: "NC",
        personnelId: person.id,
        kpiDefinitionId: payload.kpiDefinitionId ?? null,
        periodId: payload.periodId ?? null,
        source: payload.source || "Quality Assurance (QC)",
        eventDate: payload.eventDate,
        type: "Coaching",
        category: payload.category,
        errorCode: payload.errorCode,
        narrative: payload.narrative,
        recommendation: null,
        sanctionLabel: null,
        expiryDate: null,
        targetDate: payload.targetDate ?? null,
        status: "WAIT_TL",
        approverLevel: null,
        proposedById: null,
        createdById: actor.userId,
      });

      if (!created) {
        throw new NotFoundError("Gagal memuat temuan NC yang baru dibuat.");
      }

      await recordAuditLog({
        actor,
        action: "CREATE",
        entityType: "CoachingCase",
        entityId: created.id,
        unitId: person.unitId,
        periodId: payload.periodId ?? null,
        newValues: { code: created.code, mode: "NC", personnelNik: person.nik },
        meta,
      });

      invalidateCacheTags(CACHE_TAGS.COACHING);
      const actorLabel = actor.name ?? actor.email;
      await Promise.all([
        notificationService.notifyUnitLeaders(person.unitId, {
          excludeUserId: actor.userId,
          type: "COACHING_NC",
          severity: "WARNING",
          title: "Temuan Eksternal (NC) Baru",
          message: `${actorLabel} melaporkan temuan ${created.code} untuk ${person.name} (${person.nik}).`,
          href: "/coaching?tab=ext",
          entityType: "CoachingCase",
          entityId: created.id,
          actorName: actorLabel,
        }),
        notificationService.notifyCoachingApprovers({
          excludeUserId: actor.userId,
          type: "COACHING_NC",
          severity: "WARNING",
          title: "Temuan Eksternal (NC) Baru",
          message: `${actorLabel} melaporkan temuan ${created.code} untuk ${person.name} (${person.nik}).`,
          href: "/coaching?tab=ext",
          entityType: "CoachingCase",
          entityId: created.id,
          actorName: actorLabel,
        }),
      ]);
      return toCoachingCaseDto(created, "NA");
    }

    // Internal Coaching
    const allowed = allowedCoachingTypesForRole(role);
    if (!allowed.some((t) => t.key === payload.type)) {
      throw new ForbiddenError(
        `Peran ${role.toUpperCase()} tidak berwenang menerbitkan jenis ${payload.type}.`
      );
    }

    if (!payload.recommendation?.trim()) {
      throw new BadRequestError("Rekomendasi perbaikan wajib diisi.");
    }

    const needAppr = needsApprovalForType(role, payload.type);
    const existingPersonCases = await coachingRepository.findCasesByPersonnelId(
      person.id
    );
    const typeRule = getCoachingTypeRule(payload.type);

    const status = needAppr ? "WAIT_APPROVAL" : "WAIT_COMMITMENT";
    const sanctionLabel = needAppr
      ? null
      : computeSanctionLabel(
          existingPersonCases,
          payload.type,
          Boolean(payload.kpiDefinitionId)
        );
    const expiryDate = needAppr
      ? null
      : addMonthsIso(todayIsoDate(), typeRule.months);

    const created = await coachingRepository.create({
      code,
      caseKind: "INTERNAL",
      personnelId: person.id,
      kpiDefinitionId: payload.kpiDefinitionId ?? null,
      periodId: payload.periodId ?? null,
      source: payload.source || "Team Leader",
      eventDate: payload.eventDate,
      type: payload.type,
      category: payload.category,
      errorCode: payload.errorCode,
      narrative: payload.narrative,
      recommendation: payload.recommendation.trim(),
      sanctionLabel,
      expiryDate,
      targetDate: payload.targetDate ?? addMonthsIso(todayIsoDate(), 1),
      status,
      approverLevel: needAppr ? approverLevelForType(payload.type) : null,
      proposedById: needAppr ? actor.userId : null,
      createdById: actor.userId,
    });

    if (!created) {
      throw new NotFoundError("Gagal memuat data pembinaan yang baru dibuat.");
    }

    await recordAuditLog({
      actor,
      action: "CREATE",
      entityType: "CoachingCase",
      entityId: created.id,
      unitId: person.unitId,
      periodId: payload.periodId ?? null,
      newValues: {
        code: created.code,
        personnelNik: person.nik,
        type: created.type,
        status: created.status,
        sanctionLabel: created.sanctionLabel,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.COACHING);
    const actorLabel = actor.name ?? actor.email;
    if (created.status === "WAIT_APPROVAL") {
      await notificationService.notifyCoachingApprovers({
        excludeUserId: actor.userId,
        type: "COACHING_APPROVAL",
        severity: "WARNING",
        title: "Usulan Pembinaan Menunggu Persetujuan",
        message: `${actorLabel} mengajukan ${created.type} (${created.code}) untuk ${person.name} (${person.nik}).`,
        href: "/coaching?tab=appr",
        entityType: "CoachingCase",
        entityId: created.id,
        actorName: actorLabel,
      });
    } else if (created.status === "WAIT_COMMITMENT") {
      const targetUserId = await notificationService.findUserIdByNik(person.nik);
      if (targetUserId) {
        await notificationService.dispatch({
          userIds: [targetUserId],
          excludeUserId: actor.userId,
          type: "COACHING_ISSUED",
          severity: "INFO",
          title: "Pembinaan Baru Diterbitkan",
          message: `${actorLabel} menerbitkan ${created.sanctionLabel ?? created.type} (${created.code}). Mohon isi komitmen perbaikan.`,
          href: "/coaching?tab=mine",
          entityType: "CoachingCase",
          entityId: created.id,
          actorName: actorLabel,
        });
      }
    }
    return toCoachingCaseDto(created, "PENDING");
  },

  async validateNc(
    id: number,
    payload: ValidateCoachingCasePayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<CoachingCaseDto> {
    const role = resolveCoachingRole(actor);
    if (!["admin", "supervisor", "tl"].includes(role)) {
      throw new ForbiddenError(
        "Hanya Team Leader, Supervisor, atau Admin yang dapat memvalidasi temuan NC."
      );
    }

    const current = await coachingRepository.findCaseById(id);
    if (!current || !current.personnel) {
      throw new NotFoundError(`Kasus pembinaan #${id} tidak ditemukan.`);
    }
    if (current.status !== "WAIT_TL") {
      throw new BadRequestError("Kasus ini tidak berada pada status Waiting TL.");
    }

    assertPersonnelInScope(role, actor, current.personnel);

    const allowed = allowedCoachingTypesForRole(role);
    if (!allowed.some((t) => t.key === payload.type)) {
      throw new ForbiddenError(
        `Peran kamu tidak berwenang menerbitkan jenis ${payload.type}.`
      );
    }

    const needAppr = needsApprovalForType(role, payload.type);
    const existingPersonCases = await coachingRepository.findCasesByPersonnelId(
      current.personnelId
    );
    const typeRule = getCoachingTypeRule(payload.type);

    const status = needAppr ? "WAIT_APPROVAL" : "WAIT_COMMITMENT";
    const sanctionLabel = needAppr
      ? null
      : computeSanctionLabel(
          existingPersonCases,
          payload.type,
          Boolean(payload.kpiDefinitionId ?? current.kpiDefinitionId),
          current.id
        );
    const expiryDate = needAppr
      ? null
      : addMonthsIso(todayIsoDate(), typeRule.months);

    const updated = await coachingRepository.update(id, {
      kpiDefinitionId:
        payload.kpiDefinitionId !== undefined
          ? payload.kpiDefinitionId
          : current.kpiDefinitionId,
      periodId:
        payload.periodId !== undefined ? payload.periodId : current.periodId,
      eventDate: payload.eventDate ?? current.eventDate,
      type: payload.type,
      category: payload.category,
      errorCode: payload.errorCode,
      narrative: payload.narrative,
      recommendation: payload.recommendation.trim(),
      sanctionLabel,
      expiryDate,
      targetDate: payload.targetDate ?? addMonthsIso(todayIsoDate(), 1),
      status,
      approverLevel: needAppr ? approverLevelForType(payload.type) : null,
      proposedById: needAppr ? actor.userId : null,
    });

    if (!updated) {
      throw new NotFoundError("Gagal memperbarui kasus pembinaan.");
    }

    await recordAuditLog({
      actor,
      action: "VALIDATE",
      entityType: "CoachingCase",
      entityId: updated.id,
      unitId: current.personnel.unitId,
      periodId: updated.periodId,
      oldValues: { status: current.status },
      newValues: {
        status: updated.status,
        type: updated.type,
        sanctionLabel: updated.sanctionLabel,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.COACHING);
    const actorLabel = actor.name ?? actor.email;
    if (updated.status === "WAIT_APPROVAL") {
      await notificationService.notifyCoachingApprovers({
        excludeUserId: actor.userId,
        type: "COACHING_APPROVAL",
        severity: "WARNING",
        title: "Validasi NC Menunggu Persetujuan",
        message: `${actorLabel} memvalidasi ${updated.code} (${updated.type}) untuk ${current.personnel.name} dan menunggu persetujuan.`,
        href: "/coaching?tab=appr",
        entityType: "CoachingCase",
        entityId: updated.id,
        actorName: actorLabel,
      });
    } else if (updated.status === "WAIT_COMMITMENT") {
      const targetUserId = await notificationService.findUserIdByNik(
        current.personnel.nik
      );
      if (targetUserId) {
        await notificationService.dispatch({
          userIds: [targetUserId],
          excludeUserId: actor.userId,
          type: "COACHING_ISSUED",
          severity: "INFO",
          title: "Pembinaan dari Temuan NC Diterbitkan",
          message: `${actorLabel} menerbitkan ${updated.sanctionLabel ?? updated.type} (${updated.code}). Mohon isi komitmen perbaikan.`,
          href: "/coaching?tab=mine",
          entityType: "CoachingCase",
          entityId: updated.id,
          actorName: actorLabel,
        });
      }
    }
    return toCoachingCaseDto(updated, "PENDING");
  },

  async approve(
    id: number,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<CoachingCaseDto> {
    const role = resolveCoachingRole(actor);
    const current = await coachingRepository.findCaseById(id);
    if (!current || !current.personnel) {
      throw new NotFoundError(`Kasus pembinaan #${id} tidak ditemukan.`);
    }
    if (current.status !== "WAIT_APPROVAL") {
      throw new BadRequestError("Kasus ini tidak menunggu persetujuan.");
    }

    if (role !== "admin") {
      throw new ForbiddenError(
        "Persetujuan pembinaan hanya dapat dilakukan oleh Admin atau Super Admin."
      );
    }

    assertPersonnelInScope(role, actor, current.personnel);

    const existingPersonCases = await coachingRepository.findCasesByPersonnelId(
      current.personnelId
    );
    const typeRule = getCoachingTypeRule(current.type);
    const sanctionLabel = computeSanctionLabel(
      existingPersonCases,
      current.type,
      Boolean(current.kpiDefinitionId),
      current.id
    );
    const expiryDate = addMonthsIso(todayIsoDate(), typeRule.months);

    const updated = await coachingRepository.update(id, {
      status: "WAIT_COMMITMENT",
      sanctionLabel,
      expiryDate,
      approvedById: actor.userId,
      approvedAt: new Date(),
    });

    if (!updated) {
      throw new NotFoundError("Gagal menyetujui kasus pembinaan.");
    }

    await recordAuditLog({
      actor,
      action: "APPROVE",
      entityType: "CoachingCase",
      entityId: updated.id,
      unitId: current.personnel.unitId,
      periodId: updated.periodId,
      oldValues: { status: current.status },
      newValues: {
        status: updated.status,
        sanctionLabel: updated.sanctionLabel,
        expiryDate: updated.expiryDate,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.COACHING);
    const actorLabel = actor.name ?? actor.email;
    const recipientIds: number[] = [current.createdById];
    if (current.proposedById) recipientIds.push(current.proposedById);
    const personnelUserId = await notificationService.findUserIdByNik(
      current.personnel.nik
    );
    await Promise.all([
      notificationService.dispatch({
        userIds: recipientIds,
        excludeUserId: actor.userId,
        type: "COACHING_APPROVED",
        severity: "SUCCESS",
        title: "Usulan Pembinaan Disetujui",
        message: `${actorLabel} menyetujui ${updated.code} (${updated.sanctionLabel ?? updated.type}) untuk ${current.personnel.name}.`,
        href: "/coaching?tab=hist",
        entityType: "CoachingCase",
        entityId: updated.id,
        actorName: actorLabel,
      }),
      personnelUserId
        ? notificationService.dispatch({
            userIds: [personnelUserId],
            excludeUserId: actor.userId,
            type: "COACHING_ISSUED",
            severity: "INFO",
            title: "Pembinaan Diterbitkan",
            message: `${updated.sanctionLabel ?? updated.type} (${updated.code}) telah disetujui. Mohon isi komitmen perbaikan.`,
            href: "/coaching?tab=mine",
            entityType: "CoachingCase",
            entityId: updated.id,
            actorName: actorLabel,
          })
        : Promise.resolve(),
    ]);
    return toCoachingCaseDto(updated, "PENDING");
  },

  async recon(
    id: number,
    payload: ReconCoachingCasePayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<CoachingCaseDto> {
    const role = resolveCoachingRole(actor);
    const current = await coachingRepository.findCaseById(id);
    if (!current || !current.personnel) {
      throw new NotFoundError(`Kasus pembinaan #${id} tidak ditemukan.`);
    }
    if (current.status !== "WAIT_TL" && current.status !== "WAIT_APPROVAL") {
      throw new BadRequestError(
        "Hanya kasus berstatus Waiting TL atau Menunggu Persetujuan yang dapat di-Recon."
      );
    }

    if (current.status === "WAIT_APPROVAL" && role !== "admin") {
      throw new ForbiddenError(
        "Hanya Admin atau Super Admin yang berwenang menolak usulan pembinaan."
      );
    }
    if (
      current.status === "WAIT_TL" &&
      !["admin", "supervisor", "tl"].includes(role)
    ) {
      throw new ForbiddenError("Kamu tidak berwenang mengembalikan temuan ini.");
    }

    assertPersonnelInScope(role, actor, current.personnel);

    const updated = await coachingRepository.update(id, {
      status: "RECON",
      reconNote: payload.reconNote.trim(),
    });

    if (!updated) {
      throw new NotFoundError("Gagal mengembalikan kasus pembinaan.");
    }

    await recordAuditLog({
      actor,
      action: "RECON",
      entityType: "CoachingCase",
      entityId: updated.id,
      unitId: current.personnel.unitId,
      periodId: updated.periodId,
      oldValues: { status: current.status },
      newValues: { status: "RECON", reconNote: updated.reconNote },
      reason: payload.reconNote.trim(),
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.COACHING);
    const actorLabel = actor.name ?? actor.email;
    const recipientIds: number[] = [current.createdById];
    if (current.proposedById) recipientIds.push(current.proposedById);
    await notificationService.dispatch({
      userIds: recipientIds,
      excludeUserId: actor.userId,
      type: "COACHING_RECON",
      severity: "ERROR",
      title: "Pembinaan Dikembalikan (Recon)",
      message: `${actorLabel} mengembalikan ${updated.code} untuk ${current.personnel.name}: "${payload.reconNote.trim()}".`,
      href: "/coaching?tab=hist",
      entityType: "CoachingCase",
      entityId: updated.id,
      actorName: actorLabel,
    });
    return toCoachingCaseDto(updated, "NA");
  },

  async commit(
    id: number,
    payload: CommitCoachingCasePayload,
    actor: UserAccess,
    meta?: AuditRequestMeta
  ): Promise<CoachingCaseDto> {
    const role = resolveCoachingRole(actor);
    const current = await coachingRepository.findCaseById(id);
    if (!current || !current.personnel) {
      throw new NotFoundError(`Kasus pembinaan #${id} tidak ditemukan.`);
    }
    if (current.status !== "WAIT_COMMITMENT") {
      throw new BadRequestError("Kasus ini tidak berada pada tahap pengisian komitmen.");
    }

    const isSelf = Boolean(actor.nik && current.personnel.nik === actor.nik);
    const isCoach = ["admin", "supervisor", "tl"].includes(role);
    if (!isSelf && !isCoach) {
      throw new ForbiddenError(
        "Hanya personel terkait atau pembina (TL/Supervisor/Admin) yang dapat mengisi komitmen."
      );
    }
    if (!isSelf) {
      assertPersonnelInScope(role, actor, current.personnel);
    }

    const updated = await coachingRepository.update(id, {
      commitment: payload.commitment.trim(),
      commitmentOnBehalf: !isSelf,
      commitmentById: actor.userId,
      commitmentAt: new Date(),
      status: "CLOSED",
    });

    if (!updated) {
      throw new NotFoundError("Gagal menyimpan komitmen pembinaan.");
    }

    await recordAuditLog({
      actor,
      action: "COMMIT",
      entityType: "CoachingCase",
      entityId: updated.id,
      unitId: current.personnel.unitId,
      periodId: updated.periodId,
      oldValues: { status: current.status },
      newValues: {
        status: "CLOSED",
        commitmentOnBehalf: !isSelf,
      },
      meta,
    });

    invalidateCacheTags(CACHE_TAGS.COACHING);
    const actorLabel = actor.name ?? actor.email;
    const recipientIds: number[] = [current.createdById];
    if (current.proposedById) recipientIds.push(current.proposedById);
    await Promise.all([
      notificationService.dispatch({
        userIds: recipientIds,
        excludeUserId: actor.userId,
        type: "COACHING_COMMITTED",
        severity: "SUCCESS",
        title: "Komitmen Pembinaan Selesai",
        message: `${actorLabel} menyelesaikan komitmen ${updated.code} untuk ${current.personnel.name}.`,
        href: "/coaching?tab=hist",
        entityType: "CoachingCase",
        entityId: updated.id,
        actorName: actorLabel,
      }),
      notificationService.notifyCoachingApprovers({
        excludeUserId: actor.userId,
        type: "COACHING_COMMITTED",
        severity: "SUCCESS",
        title: "Komitmen Pembinaan Selesai",
        message: `${actorLabel} menyelesaikan komitmen ${updated.code} untuk ${current.personnel.name}.`,
        href: "/coaching?tab=hist",
        entityType: "CoachingCase",
        entityId: updated.id,
        actorName: actorLabel,
      }),
    ]);
    return toCoachingCaseDto(updated, "PENDING");
  },
};
