import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { permissionService } from "@/app/api/permissions/service/permission.service";
import { roleService } from "@/app/api/roles/service/role.service";
import { RolesManager } from "@/components/features/roles/RolesManager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function RolesPageContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  if (!hasPermission(access, PERMISSIONS.ROLES_READ)) {
    return (
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <ShieldAlert className="size-4" />
            Akses Ditolak (403)
          </CardTitle>
          <CardDescription>
            Kamu tidak memiliki izin <code>roles:read</code> untuk membuka
            halaman manajemen Role &amp; Permission.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Hubungi Super Admin jika kamu membutuhkan akses ini.
        </CardContent>
      </Card>
    );
  }

  const [roles, permissions] = await Promise.all([
    roleService.list(),
    permissionService.list(),
  ]);

  return (
    <RolesManager
      initialRoles={roles}
      permissionGroups={permissions.groups}
      userPermissions={access.permissions}
      isSuperadmin={access.isSuperadmin}
    />
  );
}

export default function RolesPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Roles &amp; Access Control</h1>
        <p className="text-sm text-muted-foreground">
          Kelola role dan matriks hak akses (RBAC) secara dinamis.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="text-sm text-muted-foreground">
            Memuat data role &amp; permission...
          </div>
        }
      >
        <RolesPageContent />
      </Suspense>
    </section>
  );
}
