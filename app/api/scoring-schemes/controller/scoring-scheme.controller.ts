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
  createScoringSchemePayloadSchema,
  updateScoringSchemePayloadSchema,
} from "@/app/api/scoring-schemes/payload/scoring-scheme.payload";
import { scoringSchemeService } from "@/app/api/scoring-schemes/service/scoring-scheme.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const scoringSchemeController = {
  async list({ request, searchParams }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.KPI_DEFINITION_READ);

    const activeOnly = searchParams.get("activeOnly") === "true";
    const valueType = searchParams.get("valueType") || undefined;
    const withFallback = searchParams.get("fallback") === "true";
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const allItems = withFallback
      ? (
          await scoringSchemeService.listWithFallback({
            activeOnly,
            valueType,
          })
        ).items
      : await scoringSchemeService.list({ activeOnly, valueType });

    const { items, pagination } = paginateItems(allItems, paginationParams);
    return okPaginated(items, pagination);
  },

  async getById({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.KPI_DEFINITION_READ);
    const id = parsePositiveIntParam(params.id, "id");
    const item = await scoringSchemeService.getById(id);
    return ok(item);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const payload = await parseJsonBody(
      request,
      createScoringSchemePayloadSchema
    );
    const item = await scoringSchemeService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(item, "Master Scoring berhasil dibuat.");
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      updateScoringSchemePayloadSchema
    );
    const item = await scoringSchemeService.update(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(item, "Master Scoring berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_DEFINITION_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    await scoringSchemeService.remove(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return noContent();
  },
};
