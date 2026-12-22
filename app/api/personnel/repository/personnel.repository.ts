import { db } from "@/lib/db/prisma";
import {
  getCachedActiveLeadersWithNik,
  getCachedPersonnelWithRelations,
} from "@/lib/db/queries/master-cache";

export const personnelRepository = {
  async findAllWithRelations() {
    return getCachedPersonnelWithRelations();
  },

  async findById(id: number) {
    return db.orm.public.Personnel.where({ id })
      .include("unit")
      .include("coachingCases")
      .first();
  },

  async findByNik(nik: string) {
    return db.orm.public.Personnel.where({ nik })
      .include("unit")
      .include("coachingCases")
      .first();
  },

  async findUnitById(id: number) {
    return db.orm.public.Unit.first({ id });
  },

  async findAllUnits() {
    return db.orm.public.Unit.all();
  },

  async findUsersWithNik() {
    return getCachedActiveLeadersWithNik();
  },

  async create(input: {
    nik: string;
    name: string;
    position: string | null;
    unitId: number;
    teamLeaderNik: string | null;
    supervisorNik: string | null;
    isActive: boolean;
  }) {
    const created = await db.orm.public.Personnel.create(input);
    return personnelRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      name?: string;
      position?: string | null;
      unitId?: number;
      teamLeaderNik?: string | null;
      supervisorNik?: string | null;
      isActive?: boolean;
    }
  ) {
    await db.orm.public.Personnel.where({ id }).update(input);
    return personnelRepository.findById(id);
  },

  async remove(id: number) {
    await db.orm.public.Personnel.where({ id }).delete();
  },
};
