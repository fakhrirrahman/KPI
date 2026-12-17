import { Suspense } from "react";
import { redirect } from "next/navigation";
import { roleService } from "@/app/api/roles/service/role.service";
import { unitService } from "@/app/api/units/service/unit.service";
import { userService } from "@/app/api/users/service/user.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { UsersWorkspace } from "@/components/features/users/UsersWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function UsersContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.USERS_READ)) {
    return <AccessDenied permission={PERMISSIONS.USERS_READ} />;
  }

  const [users, roles, units] = await Promise.all([
    userService.list(),
    roleService.list(),
    unitService.list(access).catch(() => []),
  ]);

  return (
    <UsersWorkspace
      initialUsers={users}
      roles={roles}
      units={units}
      currentUserId={access.userId}
      userPermissions={access.permissions}
      isSuperadmin={access.isSuperadmin}
    />
  );
}

function UsersSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <Skeleton className="h-[420px] w-full rounded-xl" />
    </div>
  );
}

export default function UsersPage() {
  return (
    <Suspense fallback={<UsersSkeleton />}>
      <UsersContent />
    </Suspense>
  );
}
