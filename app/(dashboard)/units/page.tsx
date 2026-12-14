import { Suspense } from "react";
import { redirect } from "next/navigation";
import { unitGroupService } from "@/app/api/unit-groups/service/unit-group.service";
import { unitService } from "@/app/api/units/service/unit.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { UnitsWorkspace } from "@/components/features/units/UnitsWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function UnitsContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  if (!hasPermission(access, PERMISSIONS.UNITS_READ)) {
    return <AccessDenied permission={PERMISSIONS.UNITS_READ} />;
  }

  const [groups, units] = await Promise.all([
    unitGroupService.list(),
    unitService.list(access),
  ]);

  return (
    <UnitsWorkspace
      initialGroups={groups}
      initialUnits={units}
      canManage={hasPermission(access, PERMISSIONS.UNITS_MANAGE)}
    />
  );
}

function UnitsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  );
}

export default function UnitsPage() {
  return (
    <Suspense fallback={<UnitsSkeleton />}>
      <UnitsContent />
    </Suspense>
  );
}
