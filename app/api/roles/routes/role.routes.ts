import type { ApiRoute } from "@/app/api/_http/router";
import { roleController } from "@/app/api/roles/controller/role.controller";

export const roleRoutes: ApiRoute[] = [
  { method: "GET", path: "/roles", handler: roleController.list },
  { method: "GET", path: "/roles/:id", handler: roleController.getById },
  { method: "POST", path: "/roles", handler: roleController.create },
  { method: "PATCH", path: "/roles/:id", handler: roleController.update },
  {
    method: "PUT",
    path: "/roles/:id/permissions",
    handler: roleController.syncPermissions,
  },
  { method: "DELETE", path: "/roles/:id", handler: roleController.remove },
];
