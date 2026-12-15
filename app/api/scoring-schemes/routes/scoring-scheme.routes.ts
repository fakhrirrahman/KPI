import type { ApiRoute } from "@/app/api/_http/router";
import { scoringSchemeController } from "@/app/api/scoring-schemes/controller/scoring-scheme.controller";

export const scoringSchemeRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/scoring-schemes",
    handler: scoringSchemeController.list,
  },
  {
    method: "GET",
    path: "/scoring-schemes/:id",
    handler: scoringSchemeController.getById,
  },
  {
    method: "POST",
    path: "/scoring-schemes",
    handler: scoringSchemeController.create,
  },
  {
    method: "PATCH",
    path: "/scoring-schemes/:id",
    handler: scoringSchemeController.update,
  },
  {
    method: "DELETE",
    path: "/scoring-schemes/:id",
    handler: scoringSchemeController.remove,
  },
];
