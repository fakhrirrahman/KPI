import { db } from "@/lib/db/prisma";

export const unitGroupRepository = {
  async findAll() {
    const groups = await db.orm.public.UnitGroup.include("units").all();
    return groups.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  async findById(id: number) {
    return db.orm.public.UnitGroup.where({ id }).include("units").first();
  },

  async findByCode(code: string) {
    return db.orm.public.UnitGroup.first({ code: code.toUpperCase() });
  },

  async create(input: {
    code: string;
    name: string;
    inTotalScore: boolean;
    sortOrder: number;
    isActive: boolean;
  }) {
    return db.orm.public.UnitGroup.create({
      code: input.code.toUpperCase(),
      name: input.name,
      inTotalScore: input.inTotalScore,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    });
  },

  async update(
    id: number,
    input: {
      code?: string;
      name?: string;
      inTotalScore?: boolean;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) {
    const data: {
      code?: string;
      name?: string;
      inTotalScore?: boolean;
      sortOrder?: number;
      isActive?: boolean;
    } = {};

    if (input.code !== undefined) data.code = input.code.toUpperCase();
    if (input.name !== undefined) data.name = input.name;
    if (input.inTotalScore !== undefined) data.inTotalScore = input.inTotalScore;
    if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    if (Object.keys(data).length > 0) {
      await db.orm.public.UnitGroup.where({ id }).update(data);
    }

    return unitGroupRepository.findById(id);
  },

  async remove(id: number) {
    await db.orm.public.UnitGroup.where({ id }).delete();
  },
};
