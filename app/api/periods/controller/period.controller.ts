import { requireApiPermission } from "@/app/api/_http/auth";
import {
  paginateItems,
  parsePaginationParams,
} from "@/app/api/_http/pagination";
import {
  created,
  ok,
  okPaginated,
  parseJsonBody,
  parsePositiveIntParam,
} from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import {
  createPeriodPayloadSchema,
  updatePeriodStatusPayloadSchema,
} from "@/app/api/periods/payload/period.payload";
import { periodService } from "@/app/api/periods/service/period.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const periodController = {
  async list({ request, searchParams }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.PERIODS_READ);
    const yearParam = searchParams.get("year");
    const year = yearParam
      ? parsePositiveIntParam(yearParam, "year")
      : undefined;
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const periods = await periodService.list(year);
    const { items, pagination } = paginateItems(periods, paginationParams);
    return okPaginated(items, pagination);
  },

  async getById({ request, params }: ApiContext) {
    await requireApiPermission(request, PERMISSIONS.PERIODS_READ);
    const id = parsePositiveIntParam(params.id, "id");
    const period = await periodService.getById(id);
    return ok(period);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERIODS_MANAGE
    );
    const payload = await parseJsonBody(request, createPeriodPayloadSchema);
    const period = await periodService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(period, "Periode berhasil dibuat.");
  },

  async updateStatus({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERIODS_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      updatePeriodStatusPayloadSchema
    );
    const period = await periodService.updateStatus(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(period, "Status periode berhasil diperbarui.");
  },
};
