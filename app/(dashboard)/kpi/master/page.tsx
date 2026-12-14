import { Suspense } from "react";
import { redirect } from "next/navigation";
import { kpiDefinitionService } from "@/app/api/kpi-definitions/service/kpi-definition.service";
import { unitService } from "@/app/api/units/service/unit.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { KpiMasterWorkspace } from "@/components/features/kpi/KpiMasterWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function KpiMasterContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  if (!hasPermission(access, PERMISSIONS.KPI_DEFINITION_READ)) {
    return <AccessDenied permission={PERMISSIONS.KPI_DEFINITION_READ} />;
  }

  const [definitions, units] = await Promise.all([
    kpiDefinitionService.list(access),
    unitService.list(access),
  ]);

  return (
    <KpiMasterWorkspace
      initialDefinitions={definitions}
      units={units}
      canManage={hasPermission(access, PERMISSIONS.KPI_DEFINITION_MANAGE)}
    />
  );
}

function KpiMasterSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default function KpiMasterPage() {
  return (
    <Suspense fallback={<KpiMasterSkeleton />}>
      <KpiMasterContent />
    </Suspense>
  );
}
