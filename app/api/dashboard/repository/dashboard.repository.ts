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

  async findAllPeriods() {
    const periods = await db.orm.public.Period.all();
    return periods.sort((a, b) => a.year - b.year || a.month - b.month);
  },

  async findPeriodsByYear(year: number) {
    const periods = await db.orm.public.Period.where({ year }).all();
    return periods.sort((a, b) => a.month - b.month);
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

  async findAllEntriesWithDefinition() {
    return db.orm.public.KpiEntry.include("kpiDefinition").all();
  },
};
