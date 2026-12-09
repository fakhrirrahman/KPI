import { Suspense } from "react";
import { redirect } from "next/navigation";
import { permissionService } from "@/app/api/permissions/service/permission.service";
import { roleService } from "@/app/api/roles/service/role.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { RolesWorkspace } from "@/components/features/roles/RolesWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function RolesContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  if (!hasPermission(access, PERMISSIONS.ROLES_READ)) {
    return <AccessDenied permission={PERMISSIONS.ROLES_READ} />;
  }

  const [roles, permissions] = await Promise.all([
    roleService.list(),
    permissionService.list(),
  ]);

  return (
    <RolesWorkspace
      initialRoles={roles}
      permissionGroups={permissions.groups}
      userPermissions={access.permissions}
      isSuperadmin={access.isSuperadmin}
    />
  );
}

function RolesSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <Skeleton className="h-[520px] w-full rounded-xl" />
    </div>
  );
}

export default function RolesPage() {
  return (
    <Suspense fallback={<RolesSkeleton />}>
      <RolesContent />
    </Suspense>
  );
}
