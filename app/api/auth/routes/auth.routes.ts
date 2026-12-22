import { API_RATE_LIMIT_POLICIES } from "@/app/api/_http/rate-limit";
import type { ApiRoute } from "@/app/api/_http/router";
import { authController } from "@/app/api/auth/controller/auth.controller";

export const authRoutes: ApiRoute[] = [
  {
    method: "POST",
    path: "/auth/login",
    handler: authController.login,
    rateLimit: API_RATE_LIMIT_POLICIES.LOGIN_IP,
  },
  { method: "POST", path: "/auth/logout", handler: authController.logout },
  { method: "GET", path: "/auth/me", handler: authController.me },
  {
    method: "POST",
    path: "/auth/change-password",
    handler: authController.changePassword,
    rateLimit: API_RATE_LIMIT_POLICIES.LOGIN_IP,
  },
  {
    method: "PATCH",
    path: "/auth/profile",
    handler: authController.updateProfile,
  },
];
