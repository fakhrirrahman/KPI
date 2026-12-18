import { db } from "@/lib/db/prisma";
import {
  getCachedAllSlimKpiEntries,
  getCachedKpiDefinitionsWithRelations,
  getCachedPeriods,
  getCachedUnitsWithRelations,
} from "@/lib/db/queries/master-cache";

export const coachingRepository = {
  async findAllCasesWithRelations() {
    const rows = await db.orm.public.CoachingCase.include("personnel", (p) =>
      p.include("unit")
    )
      .include("kpiDefinition", (k) => k.include("unit"))
      .include("period")
      .include("createdBy")
      .include("proposedBy")
      .include("approvedBy")
      .include("commitmentBy")
      .all();

    return rows.sort((a, b) => b.id - a.id);
  },

  async findCaseById(id: number) {
    return db.orm.public.CoachingCase.where({ id })
      .include("personnel", (p) => p.include("unit"))
      .include("kpiDefinition", (k) => k.include("unit"))
      .include("period")
      .include("createdBy")
      .include("proposedBy")
      .include("approvedBy")
      .include("commitmentBy")
      .first();
  },

  async findCasesByPersonnelId(personnelId: number) {
    return db.orm.public.CoachingCase.where({ personnelId }).all();
  },

  async findPersonnelById(id: number) {
    return db.orm.public.Personnel.where({ id }).include("unit").first();
  },

  async findAllCaseCodesByPrefix(prefix: string): Promise<string[]> {
    const rows = await db.orm.public.CoachingCase.all();
    return rows
      .map((r) => r.code)
      .filter((code) => code.startsWith(prefix));
  },

  async findAllEntries() {
    const [entries, definitions] = await Promise.all([
      getCachedAllSlimKpiEntries(),
      getCachedKpiDefinitionsWithRelations(),
    ]);
    const defById = new Map(definitions.map((d) => [d.id, d] as const));
    return entries.map((e) => ({
      ...e,
      kpiDefinition: defById.get(e.kpiDefinitionId) ?? null,
    }));
  },

  async findActiveKpiDefinitions() {
    const rows = await getCachedKpiDefinitionsWithRelations();
    return rows
      .filter((d) => d.isActive)
      .sort((a, b) => a.unitId - b.unitId || a.sortOrder - b.sortOrder);
  },

  async findAllPeriods() {
    return getCachedPeriods();
  },

  async findActiveUnits() {
    const rows = await getCachedUnitsWithRelations();
    return rows
      .filter((u) => u.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  },

  async create(input: {
    code: string;
    caseKind: string;
    personnelId: number;
    kpiDefinitionId: number | null;
    periodId: number | null;
    source: string;
    eventDate: string;
    type: string;
    category: string;
    errorCode: string;
    narrative: string;
    recommendation: string | null;
    sanctionLabel: string | null;
    expiryDate: string | null;
    targetDate: string | null;
    status: string;
    approverLevel: string | null;
    proposedById: number | null;
    createdById: number;
  }) {
    const created = await db.orm.public.CoachingCase.create(input);
    return coachingRepository.findCaseById(created.id);
  },

  async update(
    id: number,
    input: {
      kpiDefinitionId?: number | null;
      periodId?: number | null;
      eventDate?: string;
      type?: string;
      category?: string;
      errorCode?: string;
      narrative?: string;
      recommendation?: string | null;
      sanctionLabel?: string | null;
      expiryDate?: string | null;
      targetDate?: string | null;
      commitment?: string | null;
      commitmentOnBehalf?: boolean;
      commitmentById?: number | null;
      commitmentAt?: Date | null;
      status?: string;
      approverLevel?: string | null;
      proposedById?: number | null;
      approvedById?: number | null;
      approvedAt?: Date | null;
      reconNote?: string | null;
    }
  ) {
    await db.orm.public.CoachingCase.where({ id }).update(input);
    return coachingRepository.findCaseById(id);
  },
};
