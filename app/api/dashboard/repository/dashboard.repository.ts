import { db } from "@/lib/db/prisma";

export const dashboardRepository = {
  async findPeriodById(id: number) {
    return db.orm.public.Period.first({ id });
  },

  async findLatestPeriod() {
    const periods = await db.orm.public.Period.all();
    if (periods.length === 0) return null;

    periods.sort((a, b) => b.year - a.year || b.month - a.month);
    return periods[0] ?? null;
  },

  async findActiveUnitGroupsWithUnits() {
    const groups = await db.orm.public.UnitGroup.where({ isActive: true })
      .include("units")
      .all();

    return groups.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  async findActiveKpiDefinitions() {
    return db.orm.public.KpiDefinition.where({ isActive: true }).all();
  },

  async findEntriesByPeriod(periodId: number) {
    return db.orm.public.KpiEntry.where({ periodId })
      .include("kpiDefinition")
      .all();
  },
};
