import type { ApiRoute } from "@/app/api/_http/router";
import { authRoutes } from "@/app/api/auth/routes/auth.routes";
import { healthRoutes } from "@/app/api/health/routes/health.routes";
import { permissionRoutes } from "@/app/api/permissions/routes/permission.routes";
import { roleRoutes } from "@/app/api/roles/routes/role.routes";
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
];
