import { db } from "@/lib/db/prisma";

export const roleRepository = {
  async findAll() {
    return db.orm.public.Role.include("users")
      .include("permissions", (rp) => rp.include("permission"))
      .all();
  },

  async findById(id: number) {
    return db.orm.public.Role.where({ id })
      .include("users")
      .include("permissions", (rp) => rp.include("permission"))
      .first();
  },

  async findByCode(code: string) {
    return db.orm.public.Role.first({ code: code.toLowerCase() });
  },

  async findAllPermissions() {
    return db.orm.public.Permission.all();
  },

  async create(input: {
    code: string;
    name: string;
    description: string | null;
    permissionIds: number[];
  }) {
    const created = await db.orm.public.Role.create({
      code: input.code.toLowerCase(),
      name: input.name,
      description: input.description,
      isSystem: false,
    });

    const uniqueIds = Array.from(new Set(input.permissionIds));
    for (const permissionId of uniqueIds) {
      await db.orm.public.RolePermission.create({
        roleId: created.id,
        permissionId,
      });
    }

    return roleRepository.findById(created.id);
  },

  async update(
    id: number,
    input: {
      name?: string;
      description?: string | null;
      permissionIds?: number[];
    }
  ) {
    const data: {
      name?: string;
      description?: string | null;
    } = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.description !== undefined) data.description = input.description;

    if (Object.keys(data).length > 0) {
      await db.orm.public.Role.where({ id }).update(data);
    }

    if (input.permissionIds !== undefined) {
      await roleRepository.replacePermissions(id, input.permissionIds);
    }

    return roleRepository.findById(id);
  },

  async replacePermissions(roleId: number, permissionIds: number[]) {
    await db.orm.public.RolePermission.where({ roleId }).delete();

    const uniqueIds = Array.from(new Set(permissionIds));
    for (const permissionId of uniqueIds) {
      await db.orm.public.RolePermission.create({
        roleId,
        permissionId,
      });
    }

    return roleRepository.findById(roleId);
  },

  async remove(id: number) {
    await db.orm.public.Role.where({ id }).delete();
  },
};
