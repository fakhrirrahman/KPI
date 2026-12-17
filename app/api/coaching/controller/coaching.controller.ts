import {
  requireApiAnyPermission,
  requireApiPermission,
} from "@/app/api/_http/auth";
import {
  created,
  ok,
  parseJsonBody,
  parsePositiveIntParam,
} from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import {
  commitCoachingCasePayloadSchema,
  createCoachingCasePayloadSchema,
  reconCoachingCasePayloadSchema,
  validateCoachingCasePayloadSchema,
} from "@/app/api/coaching/payload/coaching.payload";
import { coachingService } from "@/app/api/coaching/service/coaching.service";
import { extractAuditRequestMeta } from "@/lib/audit/logger";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const coachingController = {
  async workspace({ request }: ApiContext) {
    const actor = await requireApiAnyPermission(request, [
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.PERSONNEL_READ,
    ]);
    const data = await coachingService.getWorkspaceData(actor);
    return ok(data);
  },

  async create({ request }: ApiContext) {
    const actor = await requireApiAnyPermission(request, [
      PERMISSIONS.COACHING_CREATE,
      PERMISSIONS.COACHING_NC_CREATE,
    ]);
    const payload = await parseJsonBody(
      request,
      createCoachingCasePayloadSchema
    );
    const result = await coachingService.create(
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return created(
      result,
      payload.mode === "NC"
        ? "Temuan eksternal (NC) berhasil dicatat."
        : "Pembinaan SDM berhasil disimpan."
    );
  },

  async validateNc({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.COACHING_CREATE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      validateCoachingCasePayloadSchema
    );
    const result = await coachingService.validateNc(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(result, "Temuan eksternal berhasil divalidasi.");
  },

  async approve({ request, params }: ApiContext) {
    const actor = await requireApiPermission(
      request,
      PERMISSIONS.COACHING_APPROVE
    );
    const id = parsePositiveIntParam(params.id, "id");
    const result = await coachingService.approve(
      id,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(result, "Usulan pembinaan berhasil disetujui.");
  },

  async recon({ request, params }: ApiContext) {
    const actor = await requireApiAnyPermission(request, [
      PERMISSIONS.COACHING_CREATE,
      PERMISSIONS.COACHING_APPROVE,
    ]);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      reconCoachingCasePayloadSchema
    );
    const result = await coachingService.recon(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(result, "Kasus berhasil dikembalikan (Recon).");
  },

  async commit({ request, params }: ApiContext) {
    const actor = await requireApiAnyPermission(request, [
      PERMISSIONS.COACHING_COMMIT,
      PERMISSIONS.COACHING_CREATE,
    ]);
    const id = parsePositiveIntParam(params.id, "id");
    const payload = await parseJsonBody(
      request,
      commitCoachingCasePayloadSchema
    );
    const result = await coachingService.commit(
      id,
      payload,
      actor,
      extractAuditRequestMeta(request.headers)
    );
    return ok(result, "Komitmen perbaikan berhasil disimpan.");
  },
};
