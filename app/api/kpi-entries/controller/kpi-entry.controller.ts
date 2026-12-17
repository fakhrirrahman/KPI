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
  checkKpiEntryPayloadSchema,
  updateKpiEntryPayloadSchema,
  upsertKpiEntryPayloadSchema,
} from "@/app/api/kpi-entries/payload/kpi-entry.payload";
import { kpiEntryService } from "@/app/api/kpi-entries/service/kpi-entry.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const kpiEntryController = {
  async list({ request, searchParams }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_ENTRY_READ
    );

    const periodIdParam = searchParams.get("periodId");
    const unitIdParam = searchParams.get("unitId");

    const periodId = periodIdParam
      ? parsePositiveIntParam(periodIdParam, "periodId")
      : undefined;
    const unitId = unitIdParam
      ? parsePositiveIntParam(unitIdParam, "unitId")
      : undefined;
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const entries = await kpiEntryService.list(actor, { periodId, unitId });
    const { items, pagination } = paginateItems(entries, paginationParams);
    return okPaginated(items, pagination);
  },

  async getById({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_ENTRY_READ
    );
    const id = parsePositiveIntParam(params.id, "id");
    const entry = await kpiEntryService.getById(id, actor);
    return ok(entry);
  },

  async upsert({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_ENTRY_CREATE
    );
    const payload = await parseJsonBody(request, upsertKpiEntryPayloadSchema);
    const { entry, isCreated } = await kpiEntryService.upsert(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );

    if (isCreated) {
      return created(entry, "Isian KPI berhasil disimpan.");
    }
    return ok(entry, "Isian KPI berhasil diperbarui.");
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_ENTRY_UPDATE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updateKpiEntryPayloadSchema);
    const entry = await kpiEntryService.update(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(entry, "Isian KPI berhasil diperbarui.");
  },

  async check({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_ENTRY_CHECK
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, checkKpiEntryPayloadSchema);
    const entry = await kpiEntryService.check(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(
      entry,
      payload.isChecked
        ? "Isian KPI berhasil diverifikasi."
        : "Isian KPI dikembalikan untuk revisi."
    );
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.KPI_ENTRY_DELETE
    );
    const id = parsePositiveIntParam(params.id, "id");
    await kpiEntryService.remove(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return noContent();
  },
};
