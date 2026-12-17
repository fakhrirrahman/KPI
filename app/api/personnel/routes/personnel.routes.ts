import type { ApiRoute } from "@/app/api/_http/router";
import { personnelController } from "@/app/api/personnel/controller/personnel.controller";

export const personnelRoutes: ApiRoute[] = [
  { method: "GET", path: "/personnel", handler: personnelController.list },
  { method: "POST", path: "/personnel", handler: personnelController.create },
  {
    method: "POST",
    path: "/personnel/import",
    handler: personnelController.importBulk,
  },
  {
    method: "PATCH",
    path: "/personnel/:id",
    handler: personnelController.update,
  },
  {
    method: "DELETE",
    path: "/personnel/:id",
    handler: personnelController.remove,
  },
];
