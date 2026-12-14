import { requireApiPermission } from "@/app/api/_http/auth";
import { ok, parsePositiveIntParam } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { dashboardService } from "@/app/api/dashboard/service/dashboard.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

export const dashboardController = {
  async summary({ request, searchParams }: ApiContext) {
    const actor = await requireApiPermission(request, PERMISSIONS.REPORTS_READ);
    const periodIdParam = searchParams.get("periodId");
    const periodId = periodIdParam
      ? parsePositiveIntParam(periodIdParam, "periodId")
      : undefined;

    const data = await dashboardService.getSummary(actor, periodId);
    return ok(data);
  },
};
