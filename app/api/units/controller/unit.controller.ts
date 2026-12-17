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
  createUnitPayloadSchema,
  updateUnitPayloadSchema,
} from "@/app/api/units/payload/unit.payload";
import { unitService } from "@/app/api/units/service/unit.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const unitController = {
  async list({ request, searchParams }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_READ);
    const unitGroupIdParam = searchParams.get("unitGroupId");
    const unitGroupId = unitGroupIdParam
      ? parsePositiveIntParam(unitGroupIdParam, "unitGroupId")
      : undefined;
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const units = await unitService.list(actor, { unitGroupId });
    const { items, pagination } = paginateItems(units, paginationParams);
    return okPaginated(items, pagination);
  },

  async getById({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_READ);
    const id = parsePositiveIntParam(params.id, "id");
    const unit = await unitService.getById(id, actor);
    return ok(unit);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_MANAGE);
    const payload = await parseJsonBody(request, createUnitPayloadSchema);
    const unit = await unitService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(unit, "Unit berhasil dibuat.");
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_MANAGE);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updateUnitPayloadSchema);
    const unit = await unitService.update(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(unit, "Unit berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.UNITS_MANAGE);
    const id = parsePositiveIntParam(params.id, "id");
    await unitService.remove(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return noContent();
  },
};
