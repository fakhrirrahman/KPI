import type { ApiRoute } from "@/app/api/_http/router";
import { authController } from "@/app/api/auth/controller/auth.controller";

export const authRoutes: ApiRoute[] = [
  { method: "POST", path: "/auth/login", handler: authController.login },
  { method: "POST", path: "/auth/register", handler: authController.register },
  { method: "POST", path: "/auth/logout", handler: authController.logout },
  { method: "GET", path: "/auth/me", handler: authController.me },
];
