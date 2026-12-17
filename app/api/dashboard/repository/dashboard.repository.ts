import { db } from "@/lib/db/prisma";
import {
  getCachedKpiDefinitionsWithRelations,
  getCachedPeriods,
  getCachedUnitGroupsWithUnits,
} from "@/lib/db/queries/master-cache";

export const dashboardRepository = {
  async findPeriodById(id: number) {
    const all = await getCachedPeriods();
    return all.find((p) => p.id === id) ?? null;
  },

  async findLatestPeriod() {
    const periods = await getCachedPeriods();
    return periods.length > 0 ? (periods[periods.length - 1] ?? null) : null;
  },

  async findAllPeriods() {
    return getCachedPeriods();
  },

  async findPeriodsByYear(year: number) {
    const periods = await getCachedPeriods();
    return periods.filter((p) => p.year === year);
  },

  async findActiveUnitGroupsWithUnits() {
    const groups = await getCachedUnitGroupsWithUnits();
    return groups.filter((g) => g.isActive);
  },

  async findActiveKpiDefinitions() {
    const definitions = await getCachedKpiDefinitionsWithRelations();
    return definitions.filter((d) => d.isActive);
  },

  async findEntriesByPeriod(periodId: number) {
    return db.orm.public.KpiEntry.where({ periodId })
      .include("kpiDefinition")
      .all();
  },

  async findEntriesByPeriodIds(periodIds: number[]) {
    if (periodIds.length === 0) return [];
    return db.orm.public.KpiEntry.where((e) => e.periodId.in(periodIds))
      .include("kpiDefinition")
      .all();
  },

  async findAllEntriesWithDefinition() {
    return db.orm.public.KpiEntry.include("kpiDefinition").all();
  },
};
