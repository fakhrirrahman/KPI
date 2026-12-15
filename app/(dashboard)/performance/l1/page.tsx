import { Suspense } from "react";
import { redirect } from "next/navigation";
import { performanceService } from "@/app/api/performance/service/performance.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { ScorecardWorkspace } from "@/components/features/performance/ScorecardWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function ScorecardL1Content() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.REPORTS_READ)) {
    return <AccessDenied permission={PERMISSIONS.REPORTS_READ} />;
  }

  const dataset = await performanceService.getMonthlyDataset(access);

  return <ScorecardWorkspace level="L1" dataset={dataset} />;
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

export default function PerformanceScorecardL1Page() {
  return (
    <Suspense fallback={<ScorecardSkeleton />}>
      <ScorecardL1Content />
    </Suspense>
  );
}
