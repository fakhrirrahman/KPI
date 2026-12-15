import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  MOCK_MASTER_UNITS,
  buildMockKpiDefinitionsForUnits,
} from "@/app/api/kpi-definitions/service/kpi-definition.mock";
import { kpiDefinitionService } from "@/app/api/kpi-definitions/service/kpi-definition.service";
import { scoringSchemeService } from "@/app/api/scoring-schemes/service/scoring-scheme.service";
import { unitService } from "@/app/api/units/service/unit.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { KpiMasterWorkspace } from "@/components/features/kpi/KpiMasterWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function KpiMasterContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.KPI_DEFINITION_READ)) {
    return <AccessDenied permission={PERMISSIONS.KPI_DEFINITION_READ} />;
  }

  const [dbUnits, schemeResult] = await Promise.all([
    unitService.list(access).catch(() => []),
    scoringSchemeService.listWithFallback(),
  ]);

  const resolvedUnits = dbUnits.length > 0 ? dbUnits : MOCK_MASTER_UNITS;

  let definitions: Awaited<ReturnType<typeof kpiDefinitionService.list>> = [];
  let isMockData = false;

  try {
    definitions = await kpiDefinitionService.list(access);
  } catch {
    definitions = [];
  }

  if (definitions.length === 0) {
    definitions = buildMockKpiDefinitionsForUnits(resolvedUnits);
    isMockData = true;
  }

  return (
    <KpiMasterWorkspace
      initialDefinitions={definitions}
      units={resolvedUnits}
      scoringSchemes={schemeResult.items}
      isMockData={isMockData}
      canManage={hasPermission(access, PERMISSIONS.KPI_DEFINITION_MANAGE)}
    />
  );
}

function KpiMasterSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24 w-full rounded-[14px]" />
        <Skeleton className="h-24 w-full rounded-[14px]" />
        <Skeleton className="h-24 w-full rounded-[14px]" />
        <Skeleton className="h-24 w-full rounded-[14px]" />
      </div>
      <Skeleton className="h-96 w-full rounded-[14px]" />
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
