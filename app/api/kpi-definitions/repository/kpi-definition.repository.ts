import { db } from "@/lib/db/prisma";

export const kpiDefinitionRepository = {
  async findAll() {
    const rows = await db.orm.public.KpiDefinition.include("unit")
      .include("scoringScheme", (scheme) => scheme.include("tiers"))
      .all();
    return rows.sort(
      (a, b) => a.unitId - b.unitId || a.sortOrder - b.sortOrder || a.id - b.id
    );
  },

  async findById(id: number) {
    return db.orm.public.KpiDefinition.where({ id })
      .include("unit")
      .include("scoringScheme", (scheme) => scheme.include("tiers"))
      .first();
  },

  async findByCode(code: string) {
    return db.orm.public.KpiDefinition.first({ code: code.toUpperCase() });
  },

  async findUnitById(id: number) {
    return db.orm.public.Unit.first({ id });
  },

  async findAllUnits() {
    return db.orm.public.Unit.all();
  },

  async findScoringSchemeById(id: number) {
    return db.orm.public.ScoringScheme.where({ id }).include("tiers").first();
  },

  async findAllScoringSchemes() {
    return db.orm.public.ScoringScheme.include("tiers").all();
  },

  async create(input: {
    unitId: number;
    scoringSchemeId: number | null;
    code: string;
    service: string;
    scope: string;
    metric: string;
    description: string | null;
    target: string;
    periodMeasurement: string | null;
    sourceData: string | null;
    weight: number;
    scoringCriteria: string | null;
    sortOrder: number;
    isActive: boolean;
  }) {
    const created = await db.orm.public.KpiDefinition.create({
      unitId: input.unitId,
      scoringSchemeId: input.scoringSchemeId,
      code: input.code.toUpperCase(),
      service: input.service,
      scope: input.scope,
      metric: input.metric,
      description: input.description,
      target: input.target,
      periodMeasurement: input.periodMeasurement,
      sourceData: input.sourceData,
      weight: input.weight,
      scoringCriteria: input.scoringCriteria,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    });
    return kpiDefinitionRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      unitId?: number;
      scoringSchemeId?: number | null;
      code?: string;
      service?: string;
      scope?: string;
      metric?: string;
      description?: string | null;
      target?: string;
      periodMeasurement?: string | null;
      sourceData?: string | null;
      weight?: number;
      scoringCriteria?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) {
    const data: {
      unitId?: number;
      scoringSchemeId?: number | null;
      code?: string;
      service?: string;
      scope?: string;
      metric?: string;
      description?: string | null;
      target?: string;
      periodMeasurement?: string | null;
      sourceData?: string | null;
      weight?: number;
      scoringCriteria?: string | null;
      sortOrder?: number;
      isActive?: boolean;
    } = {};

    if (input.unitId !== undefined) data.unitId = input.unitId;
    if (input.scoringSchemeId !== undefined)
      data.scoringSchemeId = input.scoringSchemeId;
    if (input.code !== undefined) data.code = input.code.toUpperCase();
    if (input.service !== undefined) data.service = input.service;
    if (input.scope !== undefined) data.scope = input.scope;
    if (input.metric !== undefined) data.metric = input.metric;
    if (input.description !== undefined) data.description = input.description;
    if (input.target !== undefined) data.target = input.target;
    if (input.periodMeasurement !== undefined)
      data.periodMeasurement = input.periodMeasurement;
    if (input.sourceData !== undefined) data.sourceData = input.sourceData;
    if (input.weight !== undefined) data.weight = input.weight;
    if (input.scoringCriteria !== undefined)
      data.scoringCriteria = input.scoringCriteria;
    if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    if (Object.keys(data).length > 0) {
      await db.orm.public.KpiDefinition.where({ id }).update(data);
    }

    return kpiDefinitionRepository.findById(id);
  },

  async remove(id: number) {
    await db.orm.public.KpiDefinition.where({ id }).delete();
  },
};
