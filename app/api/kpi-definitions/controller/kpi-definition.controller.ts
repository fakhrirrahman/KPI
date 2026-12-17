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
  bulkImportKpiDefinitionsPayloadSchema,
  createKpiDefinitionPayloadSchema,
  updateKpiDefinitionPayloadSchema,
} from "@/app/api/kpi-definitions/payload/kpi-definition.payload";
import { kpiDefinitionService } from "@/app/api/kpi-definitions/service/kpi-definition.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const kpiDefinitionController = {
  async list({ request, searchParams }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_READ
    );

    const unitIdParam = searchParams.get("unitId");
    const unitId = unitIdParam
      ? parsePositiveIntParam(unitIdParam, "unitId")
      : undefined;
    const activeOnly = searchParams.get("activeOnly") === "true";
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const allItems = await kpiDefinitionService.list(actor, {
      unitId,
      activeOnly,
    });
    const { items, pagination } = paginateItems(allItems, paginationParams);
    return okPaginated(items, pagination);
  },

  async getById({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_READ
    );
    const id = parsePositiveIntParam(params.id, "id");
    const item = await kpiDefinitionService.getById(id, actor);
    return ok(item);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const payload = await parseJsonBody(
      request,
      createKpiDefinitionPayloadSchema
    );
    const item = await kpiDefinitionService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(item, "Master KPI berhasil dibuat.");
  },

  async bulkImport({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const payload = await parseJsonBody(
      request,
      bulkImportKpiDefinitionsPayloadSchema
    );
    const result = await kpiDefinitionService.bulkImport(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(result, "Import master KPI berhasil diproses.");
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      updateKpiDefinitionPayloadSchema
    );
    const item = await kpiDefinitionService.update(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(item, "Master KPI berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    await kpiDefinitionService.remove(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return noContent();
  },
};
