import { Suspense } from "react";
import { redirect } from "next/navigation";
import { performanceService } from "@/app/api/performance/service/performance.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { TrendHeatmapWorkspace } from "@/components/features/performance/TrendHeatmapWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasAnyPermission, hasPermission } from "@/lib/auth/rbac";

interface TrendHeatmapPageProps {
  searchParams: Promise<{ year?: string }>;
}

async function TrendHeatmapContent({ searchParams }: TrendHeatmapPageProps) {
  const [access, resolvedParams] = await Promise.all([
    getCurrentUserAccess(),
    searchParams,
  ]);
  if (!access) {
    redirect("/");
  }

  if (
    !hasAnyPermission(access, [
      PERMISSIONS.REPORTS_READ,
      PERMISSIONS.KPI_ENTRY_READ,
    ])
  ) {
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
    <TrendHeatmapWorkspace
      key={dataset.year}
      dataset={dataset}
      canManageKpi={hasPermission(access, PERMISSIONS.KPI_DEFINITION_READ)}
      canInputKpi={hasPermission(access, PERMISSIONS.KPI_ENTRY_READ)}
    />
  );
}

function TrendHeatmapSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-[340px] w-full rounded-[14px]" />
      <Skeleton className="h-[460px] w-full rounded-[14px]" />
    </div>
  );
}

export default function PerformanceTrendsPage({
  searchParams,
}: TrendHeatmapPageProps) {
  return (
    <Suspense fallback={<TrendHeatmapSkeleton />}>
      <TrendHeatmapContent searchParams={searchParams} />
    </Suspense>
  );
}
