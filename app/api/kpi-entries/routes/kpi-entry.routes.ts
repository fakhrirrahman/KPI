import type { ApiRoute } from "@/app/api/_http/router";
import { kpiEntryController } from "@/app/api/kpi-entries/controller/kpi-entry.controller";

export const kpiEntryRoutes: ApiRoute[] = [
  { method: "GET", path: "/kpi-entries", handler: kpiEntryController.list },
  {
    method: "GET",
    path: "/kpi-entries/:id",
    handler: kpiEntryController.getById,
  },
  { method: "POST", path: "/kpi-entries", handler: kpiEntryController.upsert },
  {
    method: "PATCH",
    path: "/kpi-entries/:id",
    handler: kpiEntryController.update,
  },
  {
    method: "POST",
    path: "/kpi-entries/:id/check",
    handler: kpiEntryController.check,
  },
  {
    method: "DELETE",
    path: "/kpi-entries/:id",
    handler: kpiEntryController.remove,
  },
];
