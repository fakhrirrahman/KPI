import type { ApiRoute } from "@/app/api/_http/router";
import { permissionController } from "@/app/api/permissions/controller/permission.controller";

export const permissionRoutes: ApiRoute[] = [
  { method: "GET", path: "/permissions", handler: permissionController.list },
];
