import { requireApiAnyPermission } from "@/app/api/_http/auth";
import { BadRequestError } from "@/app/api/_http/errors";
import { ok, parsePositiveIntParam } from "@/app/api/_http/response";
import type { ApiContext } from "@/app/api/_http/router";
import { dashboardService } from "@/app/api/dashboard/service/dashboard.service";
import { PERMISSIONS } from "@/lib/auth/permissions";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateParam(value: string, name: string): string {
  if (!ISO_DATE_RE.test(value)) {
    throw new BadRequestError(
      `Parameter ${name} harus berformat YYYY-MM-DD.`
    );
  }
  const [yStr, mStr, dStr] = value.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new BadRequestError(`Parameter ${name} bukan tanggal yang valid.`);
  }
  return value;
}

export const dashboardController = {
  async summary({ request, searchParams }: ApiContext) {
    const actor = await requireApiAnyPermission(request, [
      PERMISSIONS.REPORTS_READ,
      PERMISSIONS.KPI_ENTRY_READ,
    ]);
    const periodIdParam = searchParams.get("periodId");
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    const periodId = periodIdParam
      ? parsePositiveIntParam(periodIdParam, "periodId")
      : undefined;
    const startDate = startDateParam
      ? parseIsoDateParam(startDateParam, "startDate")
      : undefined;
    const endDate = endDateParam
      ? parseIsoDateParam(endDateParam, "endDate")
      : undefined;

    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestError(
        "Tanggal mulai tidak boleh lebih besar dari tanggal selesai."
      );
    }

    const data = await dashboardService.getSummary(actor, {
      periodId,
      startDate,
      endDate,
    });
    return ok(data);
  },
};
