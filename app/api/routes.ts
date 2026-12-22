import type { ApiRoute } from "@/app/api/_http/router";
import { auditLogRoutes } from "@/app/api/audit-logs/routes/audit-log.routes";
import { authRoutes } from "@/app/api/auth/routes/auth.routes";
import { coachingRoutes } from "@/app/api/coaching/routes/coaching.routes";
import { dashboardRoutes } from "@/app/api/dashboard/routes/dashboard.routes";
import { healthRoutes } from "@/app/api/health/routes/health.routes";
import { kpiDefinitionRoutes } from "@/app/api/kpi-definitions/routes/kpi-definition.routes";
import { kpiEntryRoutes } from "@/app/api/kpi-entries/routes/kpi-entry.routes";
import { notificationRoutes } from "@/app/api/notifications/routes/notification.routes";
import { periodRoutes } from "@/app/api/periods/routes/period.routes";
import { permissionRoutes } from "@/app/api/permissions/routes/permission.routes";
import { personnelRoutes } from "@/app/api/personnel/routes/personnel.routes";
import { roleRoutes } from "@/app/api/roles/routes/role.routes";
import { scoringSchemeRoutes } from "@/app/api/scoring-schemes/routes/scoring-scheme.routes";
import { unitGroupRoutes } from "@/app/api/unit-groups/routes/unit-group.routes";
import { unitRoutes } from "@/app/api/units/routes/unit.routes";
import { userRoutes } from "@/app/api/users/routes/user.routes";

/**
 * Daftar pusat seluruh route API (base path: /api).
 * Setiap fitur mendefinisikan route-nya sendiri di `app/api/<fitur>/routes/<fitur>.routes.ts`,
 * lalu cukup di-spread di array ini.
 */
export const apiRoutes: ApiRoute[] = [
  ...healthRoutes,
  ...authRoutes,
  ...userRoutes,
  ...roleRoutes,
  ...permissionRoutes,
  ...unitGroupRoutes,
  ...unitRoutes,
  ...periodRoutes,
  ...scoringSchemeRoutes,
  ...kpiDefinitionRoutes,
  ...kpiEntryRoutes,
  ...dashboardRoutes,
  ...personnelRoutes,
  ...coachingRoutes,
  ...auditLogRoutes,
  ...notificationRoutes,
];
