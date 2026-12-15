import { Suspense } from "react";
import { redirect } from "next/navigation";
import { performanceService } from "@/app/api/performance/service/performance.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { TrendHeatmapWorkspace } from "@/components/features/performance/TrendHeatmapWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function TrendHeatmapContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.REPORTS_READ)) {
    return <AccessDenied permission={PERMISSIONS.REPORTS_READ} />;
  }

  const dataset = await performanceService.getMonthlyDataset(access);

  return <TrendHeatmapWorkspace dataset={dataset} />;
}

function TrendHeatmapSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-[340px] w-full rounded-[14px]" />
      <Skeleton className="h-[460px] w-full rounded-[14px]" />
    </div>
  );
}

export default function PerformanceTrendsPage() {
  return (
    <Suspense fallback={<TrendHeatmapSkeleton />}>
      <TrendHeatmapContent />
    </Suspense>
  );
}
