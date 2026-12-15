import { Suspense } from "react";
import { redirect } from "next/navigation";
import { scoringSchemeService } from "@/app/api/scoring-schemes/service/scoring-scheme.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { ScoringMasterWorkspace } from "@/components/features/kpi/ScoringMasterWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function ScoringMasterContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.KPI_DEFINITION_READ)) {
    return <AccessDenied permission={PERMISSIONS.KPI_DEFINITION_READ} />;
  }

  const { items: schemes, isMockData } =
    await scoringSchemeService.listWithFallback();

  return (
    <ScoringMasterWorkspace
      initialSchemes={schemes}
      isMockData={isMockData}
      canManage={hasPermission(access, PERMISSIONS.KPI_DEFINITION_MANAGE)}
    />
  );
}

function ScoringMasterSkeleton() {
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

export default function ScoringMasterPage() {
  return (
    <Suspense fallback={<ScoringMasterSkeleton />}>
      <ScoringMasterContent />
    </Suspense>
  );
}
