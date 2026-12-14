import { Suspense } from "react";
import { redirect } from "next/navigation";
import { periodService } from "@/app/api/periods/service/period.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { PeriodsWorkspace } from "@/components/features/periods/PeriodsWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function PeriodsContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  if (!hasPermission(access, PERMISSIONS.PERIODS_READ)) {
    return <AccessDenied permission={PERMISSIONS.PERIODS_READ} />;
  }

  const periods = await periodService.list();

  return (
    <PeriodsWorkspace
      initialPeriods={periods}
      canManage={hasPermission(access, PERMISSIONS.PERIODS_MANAGE)}
    />
  );
}

function PeriodsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default function PeriodsPage() {
  return (
    <Suspense fallback={<PeriodsSkeleton />}>
      <PeriodsContent />
    </Suspense>
  );
}
