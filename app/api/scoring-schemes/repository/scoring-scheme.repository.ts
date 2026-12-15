import type { ScoringTierInput } from "@/app/api/scoring-schemes/payload/scoring-scheme.payload";
import { db } from "@/lib/db/prisma";

export const scoringSchemeRepository = {
  async findAll() {
    const rows = await db.orm.public.ScoringScheme.include("tiers")
      .include("kpiDefinitions")
      .all();
    return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  async findById(id: number) {
    return db.orm.public.ScoringScheme.where({ id })
      .include("tiers")
      .include("kpiDefinitions")
      .first();
  },

  async findByCode(code: string) {
    return db.orm.public.ScoringScheme.first({ code: code.toUpperCase() });
  },

  async create(input: {
    code: string;
    name: string;
    description: string | null;
    valueType: string;
    direction: string;
    unitLabel: string | null;
    isActive: boolean;
    sortOrder: number;
    tiers: ScoringTierInput[];
  }) {
    const created = await db.orm.public.ScoringScheme.create({
      code: input.code.toUpperCase(),
      name: input.name,
      description: input.description,
      valueType: input.valueType,
      direction: input.direction,
      unitLabel: input.unitLabel,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    });

    for (let i = 0; i < input.tiers.length; i++) {
      const tier = input.tiers[i]!;
      await db.orm.public.ScoringTier.create({
        scoringSchemeId: created.id,
        label: tier.label,
        operator: tier.operator,
        minValue: tier.minValue ?? null,
        maxValue: tier.maxValue ?? null,
        matchText: tier.matchText ?? null,
        scoreRatio: tier.scoreRatio,
        achievementStatus: tier.achievementStatus,
        sortOrder: tier.sortOrder ?? i,
      });
    }

    return scoringSchemeRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      code?: string;
      name?: string;
      description?: string | null;
      valueType?: string;
      direction?: string;
      unitLabel?: string | null;
      isActive?: boolean;
      sortOrder?: number;
      tiers?: ScoringTierInput[];
    }
  ) {
    const data: {
      code?: string;
      name?: string;
      description?: string | null;
      valueType?: string;
      direction?: string;
      unitLabel?: string | null;
      isActive?: boolean;
      sortOrder?: number;
    } = {};

    if (input.code !== undefined) data.code = input.code.toUpperCase();
    if (input.name !== undefined) data.name = input.name;
    if (input.description !== undefined) data.description = input.description;
    if (input.valueType !== undefined) data.valueType = input.valueType;
    if (input.direction !== undefined) data.direction = input.direction;
    if (input.unitLabel !== undefined) data.unitLabel = input.unitLabel;
    if (input.isActive !== undefined) data.isActive = input.isActive;
    if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;

    if (Object.keys(data).length > 0) {
      await db.orm.public.ScoringScheme.where({ id }).update(data);
    }

    if (input.tiers !== undefined) {
      await db.orm.public.ScoringTier.where({ scoringSchemeId: id }).delete();
      for (let i = 0; i < input.tiers.length; i++) {
        const tier = input.tiers[i]!;
        await db.orm.public.ScoringTier.create({
          scoringSchemeId: id,
          label: tier.label,
          operator: tier.operator,
          minValue: tier.minValue ?? null,
          maxValue: tier.maxValue ?? null,
          matchText: tier.matchText ?? null,
          scoreRatio: tier.scoreRatio,
          achievementStatus: tier.achievementStatus,
          sortOrder: tier.sortOrder ?? i,
        });
      }
    }

    return scoringSchemeRepository.findById(id);
  },

  async remove(id: number) {
    await db.orm.public.ScoringScheme.where({ id }).delete();
  },
};
