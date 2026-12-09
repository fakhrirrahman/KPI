import {
  created,
  noContent,
  ok,
  parseJsonBody,
  parsePositiveIntParam,
} from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import {
  createUserPayloadSchema,
  updateUserPayloadSchema,
} from "@/app/api/users/payload/user.payload";
import { userService } from "@/app/api/users/service/user.service";

export const userController = {
  async list() {
    const users = await userService.list();
    return ok(users);
  },

  async getById({ params }: ApiContext) {
    const id = parsePositiveIntParam(params.id, "id");
    const user = await userService.getById(id);
    return ok(user);
  },

  async create({ request }: ApiContext) {
    const payload = await parseJsonBody(request, createUserPayloadSchema);
    const user = await userService.create(payload);
    return created(user, "User berhasil dibuat.");
  },

  async update({ request, params }: ApiContext) {
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updateUserPayloadSchema);
    const user = await userService.update(id, payload);
    return ok(user, "User berhasil diperbarui.");
  },

  async remove({ params }: ApiContext) {
    const id = parsePositiveIntParam(params.id, "id");
    await userService.remove(id);
    return noContent();
  },
};
