import type { ApiRoute } from "@/app/api/_http/router";
import { unitController } from "@/app/api/units/controller/unit.controller";

export const unitRoutes: ApiRoute[] = [
  { method: "GET", path: "/units", handler: unitController.list },
  { method: "GET", path: "/units/:id", handler: unitController.getById },
  { method: "POST", path: "/units", handler: unitController.create },
  { method: "PATCH", path: "/units/:id", handler: unitController.update },
  { method: "DELETE", path: "/units/:id", handler: unitController.remove },
];
