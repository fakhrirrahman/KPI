import { Suspense } from "react";
import { redirect } from "next/navigation";
import { performanceService } from "@/app/api/performance/service/performance.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { ScorecardWorkspace } from "@/components/features/performance/ScorecardWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import {
  getAccessibleScorecardLevels,
  getCurrentUserAccess,
  hasPermission,
} from "@/lib/auth/rbac";

interface ScorecardPageProps {
  searchParams: Promise<{ year?: string }>;
}

async function ScorecardL2Content({ searchParams }: ScorecardPageProps) {
  const [access, resolvedParams] = await Promise.all([
    getCurrentUserAccess(),
    searchParams,
  ]);
  if (!access) {
    redirect("/");
  }

  if (!getAccessibleScorecardLevels(access).includes("L2")) {
    return <AccessDenied permission={PERMISSIONS.REPORTS_READ} />;
  }

  const parsedYear = resolvedParams.year ? Number(resolvedParams.year) : undefined;
  const requestedYear =
    parsedYear !== undefined && Number.isInteger(parsedYear)
      ? parsedYear
      : undefined;

  const dataset = await performanceService.getMonthlyDataset(
    access,
    requestedYear
  );

  return (
    <ScorecardWorkspace
      key={dataset.year}
      level="L2"
      dataset={dataset}
      canExport={hasPermission(access, PERMISSIONS.REPORTS_EXPORT)}
      canManageKpi={hasPermission(access, PERMISSIONS.KPI_DEFINITION_READ)}
      canInputKpi={hasPermission(access, PERMISSIONS.KPI_ENTRY_READ)}
    />
  );
}

function ScorecardSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
      </div>
      <Skeleton className="h-[460px] w-full rounded-[14px]" />
    </div>
  );
}

export default function PerformanceScorecardL2Page({
  searchParams,
}: ScorecardPageProps) {
  return (
    <Suspense fallback={<ScorecardSkeleton />}>
      <ScorecardL2Content searchParams={searchParams} />
    </Suspense>
  );
}
