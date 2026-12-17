import { db } from "@/lib/db/prisma";

export const personnelRepository = {
  async findAllWithRelations() {
    const rows = await db.orm.public.Personnel.include("unit")
      .include("coachingCases")
      .all();
    return rows.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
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
    const users = await db.orm.public.User.include("roles", (ur) =>
      ur.include("role")
    ).all();
    return users
      .filter((u) => u.isActive && u.nik)
      .map((u) => ({
        id: u.id,
        nik: u.nik!,
        name: u.name ?? u.email,
        roleCodes: u.roles
          .map((ur) => ur.role?.code)
          .filter((code): code is string => Boolean(code)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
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
