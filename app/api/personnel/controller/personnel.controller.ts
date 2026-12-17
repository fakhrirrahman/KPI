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
  createPersonnelPayloadSchema,
  importPersonnelPayloadSchema,
  updatePersonnelPayloadSchema,
} from "@/app/api/personnel/payload/personnel.payload";
import { personnelService } from "@/app/api/personnel/service/personnel.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const personnelController = {
  async list({ request, searchParams }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERSONNEL_READ
    );

    const unitIdParam = searchParams.get("unitId");
    const unitId = unitIdParam
      ? parsePositiveIntParam(unitIdParam, "unitId")
      : undefined;
    const search = searchParams.get("search") ?? undefined;
    const paginationParams = parsePaginationParams(searchParams, 10, 100);

    const rows = await personnelService.list(actor, { unitId, search });
    const { items, pagination } = paginateItems(rows, paginationParams);
    return okPaginated(items, pagination);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERSONNEL_MANAGE
    );
    const payload = await parseJsonBody(request, createPersonnelPayloadSchema);
    const person = await personnelService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(person, "Data personel berhasil ditambahkan.");
  },

  async importBulk({ request }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERSONNEL_MANAGE
    );
    const payload = await parseJsonBody(request, importPersonnelPayloadSchema);
    const summary = await personnelService.importBulk(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(
      summary,
      `Import selesai: ${summary.created} baru, ${summary.updated} diperbarui.`
    );
  },

  async update({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERSONNEL_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(request, updatePersonnelPayloadSchema);
    const person = await personnelService.update(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(person, "Data personel berhasil diperbarui.");
  },

  async remove({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.PERSONNEL_MANAGE
    );
    const id = parsePositiveIntParam(params.id, "id");
    await personnelService.remove(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return noContent();
  },
};
