import { requireApiPermission } from "@/app/api/_http/auth";
import {
  paginateItems,
  parsePaginationParams,
} from "@/app/api/_http/pagination";
import {
  created,
  noContent,
  ok,
  okPaginated,
  parseJsonBody,
  parsePositiveIntParam,
} from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import {
  createUnitGroupPayloadSchema,
  updateUnitGroupPayloadSchema,
} from "@/app/api/unit-groups/payload/unit-group.payload";
import { unitGroupService } from "@/app/api/unit-groups/service/unit-group.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const unitGroupController = {
  async list({ request, searchParams }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.UNITS_READ);
    const paginationParams = parsePaginationParams(searchParams, 10, 100);
    const groups = await unitGroupService.list();
    const { items, pagination } = paginateItems(groups, paginationParams);
    return okPaginated(items, pagination);
  },

  async getById({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.UNITS_READ);
    const id = parsePositiveIntParam(params.id, "id");
    const group = await unitGroupService.getById(id);
    return ok(group);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_MANAGE);
    const payload = await parseJsonBody(request, createUnitGroupPayloadSchema);
    const group = await unitGroupService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(group, "UnitGroup berhasil dibuat.");
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_MANAGE);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updateUnitGroupPayloadSchema);
    const group = await unitGroupService.update(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(group, "UnitGroup berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_MANAGE);
    const id = parsePositiveIntParam(params.id, "id");
    await unitGroupService.remove(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return noContent();
  },
};
