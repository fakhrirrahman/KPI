import { db } from "@/lib/db/prisma";
import { getCachedPeriods } from "@/lib/db/queries/master-cache";

export const periodRepository = {
  async findAll(year?: number) {
    const all = await getCachedPeriods();
    const rows =
      year !== undefined ? all.filter((p) => p.year === year) : [...all];

    return rows.sort((a, b) => b.year - a.year || a.month - b.month);
  },

  async findById(id: number) {
    return db.orm.public.Period.first({ id });
  },

  async findByYearMonth(year: number, month: number) {
    return db.orm.public.Period.first({ year, month });
  },

  async create(input: {
    year: number;
    month: number;
    label: string;
    status: string;
    lockedAt?: Date | null;
    lockedById?: number | null;
  }) {
    return db.orm.public.Period.create({
      year: input.year,
      month: input.month,
      label: input.label,
      status: input.status,
      lockedAt: input.lockedAt ?? null,
      lockedById: input.lockedById ?? null,
    });
  },

  async updateStatus(
    id: number,
    input: {
      status: string;
      lockedAt: Date | null;
      lockedById: number | null;
    }
  ) {
    await db.orm.public.Period.where({ id }).update({
      status: input.status,
      lockedAt: input.lockedAt,
      lockedById: input.lockedById,
    });
    return periodRepository.findById(id);
  },
};
