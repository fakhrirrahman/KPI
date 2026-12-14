import type { ApiRoute } from "@/app/api/_http/router";
import { dashboardController } from "@/app/api/dashboard/controller/dashboard.controller";

export const dashboardRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/dashboard/summary",
    handler: dashboardController.summary,
  },
];
