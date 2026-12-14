import type { ApiRoute } from "@/app/api/_http/router";
import { kpiDefinitionController } from "@/app/api/kpi-definitions/controller/kpi-definition.controller";

export const kpiDefinitionRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/kpi-definitions",
    handler: kpiDefinitionController.list,
  },
  {
    method: "POST",
    path: "/kpi-definitions/bulk-import",
    handler: kpiDefinitionController.bulkImport,
  },
  {
    method: "GET",
    path: "/kpi-definitions/:id",
    handler: kpiDefinitionController.getById,
  },
  {
    method: "POST",
    path: "/kpi-definitions",
    handler: kpiDefinitionController.create,
  },
  {
    method: "PATCH",
    path: "/kpi-definitions/:id",
    handler: kpiDefinitionController.update,
  },
  {
    method: "DELETE",
    path: "/kpi-definitions/:id",
    handler: kpiDefinitionController.remove,
  },
];
