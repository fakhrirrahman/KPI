import type { ApiRoute } from "@/app/api/_http/router";
import { userController } from "@/app/api/users/controller/user.controller";

export const userRoutes: ApiRoute[] = [
  { method: "GET", path: "/users", handler: userController.list },
  { method: "GET", path: "/users/:id", handler: userController.getById },
  { method: "POST", path: "/users", handler: userController.create },
  { method: "PATCH", path: "/users/:id", handler: userController.update },
  { method: "DELETE", path: "/users/:id", handler: userController.remove },
];
