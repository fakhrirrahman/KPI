import type { ApiRoute } from "@/app/api/_http/router";
import { healthController } from "@/app/api/health/controller/health.controller";

export const healthRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/health",
    handler: healthController.check,
    rateLimit: false,
  },
];
