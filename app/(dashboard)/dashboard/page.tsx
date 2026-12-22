import { Suspense } from "react";
import { redirect } from "next/navigation";
import { dashboardService } from "@/app/api/dashboard/service/dashboard.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { DashboardWorkspace } from "@/components/features/dashboard/DashboardWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import {
  getCurrentUserAccess,
  hasAnyPermission,
  hasPermission,
} from "@/lib/auth/rbac";

async function DashboardContent() {
  const access = await getCurrentUserAccess();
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

  const initialData = await dashboardService.getSummary(access);

  return (
    <DashboardWorkspace
      initialData={initialData}
      hasAllUnitsAccess={access.hasAllUnitsAccess}
      canOpenWallboard={hasPermission(access, PERMISSIONS.REPORTS_READ)}
      canInputKpi={hasPermission(access, PERMISSIONS.KPI_ENTRY_READ)}
      canExport={hasPermission(access, PERMISSIONS.REPORTS_EXPORT)}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-[18px]" aria-label="Memuat ringkasan KPI">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-7 w-56 rounded-lg" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-40 rounded-[10px]" />
          <Skeleton className="h-10 w-48 rounded-[10px]" />
          <Skeleton className="h-10 w-28 rounded-[10px]" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-12">
        <Skeleton className="h-80 rounded-2xl lg:col-span-8" />
        <Skeleton className="h-80 rounded-2xl lg:col-span-4" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
