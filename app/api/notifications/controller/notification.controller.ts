import { requireApiAuth } from "@/app/api/_http/auth";
import { ok, parsePositiveIntParam } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { notificationService } from "@/app/api/notifications/service/notification.service";

export const notificationController = {
  async list({ request, searchParams }: ApiContext) {
    const actor = await requireApiAuth(request);
    const limitRaw = searchParams.get("limit");
    const parsedLimit = limitRaw ? Number(limitRaw) : 30;
    const limit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 50)
        : 30;

    const result = await notificationService.listForUser(actor, limit);
    return ok(result);
  },

  async markRead({ request, params }: ApiContext) {
    const actor = await requireApiAuth(request);
    const id = parsePositiveIntParam(params.id, "id");
    const item = await notificationService.markRead(id, actor);
    return ok(item);
  },

  async markAllRead({ request }: ApiContext) {
    const actor = await requireApiAuth(request);
    const result = await notificationService.markAllRead(actor);
    return ok(result, "Semua notifikasi ditandai sudah dibaca.");
  },
};
