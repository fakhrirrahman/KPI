import { db } from "@/lib/db/prisma";
import {
  getCachedKpiDefinitionsWithRelations,
  getCachedPeriods,
} from "@/lib/db/queries/master-cache";
import type { JsonSafeValue } from "@/lib/kpi/scoring";

export const kpiEntryRepository = {
  async findAll(periodId?: number) {
    const query =
      periodId !== undefined
        ? db.orm.public.KpiEntry.where({ periodId })
        : db.orm.public.KpiEntry;

    const [rows, definitions, periods] = await Promise.all([
      query
        .select(
          "id",
          "kpiDefinitionId",
          "periodId",
          "actualValue",
          "score",
          "weightSnapshot",
          "achievementStatus",
          "remark",
          "status",
          "isChecked",
          "reviewNote",
          "checkedById",
          "checkedAt",
          "createdById",
          "updatedById",
          "createdAt",
          "updatedAt"
        )
        .all(),
      getCachedKpiDefinitionsWithRelations(),
      getCachedPeriods(),
    ]);

    const defById = new Map(definitions.map((d) => [d.id, d] as const));
    const periodById = new Map(periods.map((p) => [p.id, p] as const));

    return rows.map((row) => ({
      ...row,
      kpiDefinition: defById.get(row.kpiDefinitionId) ?? null,
      period: periodById.get(row.periodId) ?? null,
    }));
  },

  async findById(id: number) {
    return db.orm.public.KpiEntry.where({ id })
      .include("kpiDefinition")
      .include("period")
      .first();
  },

  async findByDefinitionAndPeriod(kpiDefinitionId: number, periodId: number) {
    return db.orm.public.KpiEntry.where({ kpiDefinitionId, periodId })
      .include("kpiDefinition")
      .include("period")
      .first();
  },

  async findDefinitionById(id: number) {
    return db.orm.public.KpiDefinition.where({ id })
      .include("scoringScheme", (scheme) => scheme.include("tiers"))
      .first();
  },

  async findPeriodById(id: number) {
    return db.orm.public.Period.first({ id });
  },

  async create(input: {
    kpiDefinitionId: number;
    periodId: number;
    actualValue: string | null;
    score: number;
    weightSnapshot: number;
    scoringSnapshot?: JsonSafeValue | null;
    achievementStatus: string;
    remark: string | null;
    status: string;
    createdById: number;
  }) {
    const created = await db.orm.public.KpiEntry.create({
      kpiDefinitionId: input.kpiDefinitionId,
      periodId: input.periodId,
      actualValue: input.actualValue,
      score: input.score,
      weightSnapshot: input.weightSnapshot,
      scoringSnapshot: input.scoringSnapshot ?? null,
      achievementStatus: input.achievementStatus,
      remark: input.remark,
      status: input.status,
      isChecked: false,
      createdById: input.createdById,
    });
    return kpiEntryRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      actualValue?: string | null;
      score?: number;
      weightSnapshot?: number;
      scoringSnapshot?: JsonSafeValue | null;
      achievementStatus?: string;
      remark?: string | null;
      status?: string;
      isChecked?: boolean;
      reviewNote?: string | null;
      checkedById?: number | null;
      checkedAt?: Date | null;
      updatedById?: number;
    }
  ) {
    const data: {
      actualValue?: string | null;
      score?: number;
      weightSnapshot?: number;
      scoringSnapshot?: JsonSafeValue | null;
      achievementStatus?: string;
      remark?: string | null;
      status?: string;
      isChecked?: boolean;
      reviewNote?: string | null;
      checkedById?: number | null;
      checkedAt?: Date | null;
      updatedById?: number;
    } = {};

    if (input.actualValue !== undefined) data.actualValue = input.actualValue;
    if (input.score !== undefined) data.score = input.score;
    if (input.weightSnapshot !== undefined)
      data.weightSnapshot = input.weightSnapshot;
    if (input.scoringSnapshot !== undefined)
      data.scoringSnapshot = input.scoringSnapshot;
    if (input.achievementStatus !== undefined)
      data.achievementStatus = input.achievementStatus;
    if (input.remark !== undefined) data.remark = input.remark;
    if (input.status !== undefined) data.status = input.status;
    if (input.isChecked !== undefined) data.isChecked = input.isChecked;
    if (input.reviewNote !== undefined) data.reviewNote = input.reviewNote;
    if (input.checkedById !== undefined) data.checkedById = input.checkedById;
    if (input.checkedAt !== undefined) data.checkedAt = input.checkedAt;
    if (input.updatedById !== undefined) data.updatedById = input.updatedById;

    if (Object.keys(data).length > 0) {
      await db.orm.public.KpiEntry.where({ id }).update(data);
    }

    return kpiEntryRepository.findById(id);
  },

  async remove(id: number) {
    await db.orm.public.KpiEntry.where({ id }).delete();
  },
};
