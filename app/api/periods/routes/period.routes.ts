import type { ApiRoute } from "@/app/api/_http/router";
import { periodController } from "@/app/api/periods/controller/period.controller";

export const periodRoutes: ApiRoute[] = [
  { method: "GET", path: "/periods", handler: periodController.list },
  { method: "GET", path: "/periods/:id", handler: periodController.getById },
  { method: "POST", path: "/periods", handler: periodController.create },
  {
    method: "PATCH",
    path: "/periods/:id/status",
    handler: periodController.updateStatus,
  },
];
