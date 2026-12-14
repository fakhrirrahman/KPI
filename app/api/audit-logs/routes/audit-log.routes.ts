import type { ApiRoute } from "@/app/api/_http/router";
import { auditLogController } from "@/app/api/audit-logs/controller/audit-log.controller";

export const auditLogRoutes: ApiRoute[] = [
  { method: "GET", path: "/audit-logs", handler: auditLogController.list },
];
