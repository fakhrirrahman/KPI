import { db } from "@/lib/db/prisma";

export interface NormalizedRoleAssignment {
  roleId: number;
  unitId: number | null;
}

export const userRepository = {
  async findAll() {
    return db.orm.public.User.include("roles", (ur) =>
      ur.include("role").include("unit")
    ).all();
  },

  async findById(id: number) {
    return db.orm.public.User.where({ id })
      .include("roles", (ur) => ur.include("role").include("unit"))
      .first();
  },

  async findByEmail(email: string) {
    return db.orm.public.User.first({ email: email.toLowerCase() });
  },

  async findByUsername(username: string) {
    return db.orm.public.User.first({ username });
  },

  async findByNik(nik: string) {
    return db.orm.public.User.first({ nik });
  },

  async findAllRoles() {
    return db.orm.public.Role.all();
  },

  async findAllUnits() {
    return db.orm.public.Unit.all();
  },

  async create(input: {
    email: string;
    username: string | null;
    nik: string | null;
    name: string | null;
    passwordHash: string;
    isActive: boolean;
    roleAssignments: NormalizedRoleAssignment[];
  }) {
    const created = await db.orm.public.User.create({
      email: input.email.toLowerCase(),
      username: input.username,
      nik: input.nik,
      name: input.name,
      passwordHash: input.passwordHash,
      isActive: input.isActive,
    });

    for (const assignment of input.roleAssignments) {
      await db.orm.public.UserRole.create({
        userId: created.id,
        roleId: assignment.roleId,
        unitId: assignment.unitId,
      });
    }

    return userRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      email?: string;
      username?: string | null;
      nik?: string | null;
      name?: string | null;
      passwordHash?: string;
      isActive?: boolean;
      roleAssignments?: NormalizedRoleAssignment[];
    }
  ) {
    const data: {
      email?: string;
      username?: string | null;
      nik?: string | null;
      name?: string | null;
      passwordHash?: string;
      isActive?: boolean;
    } = {};

    if (input.email !== undefined) data.email = input.email.toLowerCase();
    if (input.username !== undefined) data.username = input.username;
    if (input.nik !== undefined) data.nik = input.nik;
    if (input.name !== undefined) data.name = input.name;
    if (input.passwordHash !== undefined) data.passwordHash = input.passwordHash;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    if (Object.keys(data).length > 0) {
      await db.orm.public.User.where({ id }).update(data);
    }

    if (input.roleAssignments !== undefined) {
      await userRepository.replaceRoles(id, input.roleAssignments);
    }

    return userRepository.findById(id);
  },

  async replaceRoles(
    userId: number,
    roleAssignments: NormalizedRoleAssignment[]
  ) {
    await db.orm.public.UserRole.where({ userId }).delete();

    const seen = new Set<string>();
    for (const assignment of roleAssignments) {
      const key = `${assignment.roleId}:${assignment.unitId ?? "null"}`;
      if (seen.has(key)) continue;
      seen.add(key);

      await db.orm.public.UserRole.create({
        userId,
        roleId: assignment.roleId,
        unitId: assignment.unitId,
      });
    }

    return userRepository.findById(userId);
  },

  async remove(id: number) {
    await db.orm.public.User.where({ id }).delete();
  },
};
