import { db } from "@/lib/db/prisma";

export const unitRepository = {
  async findAll() {
    const units = await db.orm.public.Unit.include("unitGroup")
      .include("kpiDefinitions")
      .all();
    return units.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  async findById(id: number) {
    return db.orm.public.Unit.where({ id })
      .include("unitGroup")
      .include("kpiDefinitions")
      .first();
  },

  async findByCode(code: string) {
    return db.orm.public.Unit.first({ code: code.toUpperCase() });
  },

  async findUnitGroupById(id: number) {
    return db.orm.public.UnitGroup.first({ id });
  },

  async create(input: {
    unitGroupId: number;
    code: string;
    name: string;
    level: string;
    sortOrder: number;
    isActive: boolean;
  }) {
    const created = await db.orm.public.Unit.create({
      unitGroupId: input.unitGroupId,
      code: input.code.toUpperCase(),
      name: input.name,
      level: input.level,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    });
    return unitRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      unitGroupId?: number;
      code?: string;
      name?: string;
      level?: string;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) {
    const data: {
      unitGroupId?: number;
      code?: string;
      name?: string;
      level?: string;
      sortOrder?: number;
      isActive?: boolean;
    } = {};

    if (input.unitGroupId !== undefined) data.unitGroupId = input.unitGroupId;
    if (input.code !== undefined) data.code = input.code.toUpperCase();
    if (input.name !== undefined) data.name = input.name;
    if (input.level !== undefined) data.level = input.level;
    if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    if (Object.keys(data).length > 0) {
      await db.orm.public.Unit.where({ id }).update(data);
    }

    return unitRepository.findById(id);
  },

  async remove(id: number) {
    await db.orm.public.Unit.where({ id }).delete();
  },
};
