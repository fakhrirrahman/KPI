import type { ApiRoute } from "@/app/api/_http/router";
import { unitGroupController } from "@/app/api/unit-groups/controller/unit-group.controller";

export const unitGroupRoutes: ApiRoute[] = [
  { method: "GET", path: "/unit-groups", handler: unitGroupController.list },
  {
    method: "GET",
    path: "/unit-groups/:id",
    handler: unitGroupController.getById,
  },
  { method: "POST", path: "/unit-groups", handler: unitGroupController.create },
  {
    method: "PATCH",
    path: "/unit-groups/:id",
    handler: unitGroupController.update,
  },
  {
    method: "DELETE",
    path: "/unit-groups/:id",
    handler: unitGroupController.remove,
  },
];
