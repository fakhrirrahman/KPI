import { Suspense } from "react";
import { redirect } from "next/navigation";
import { dashboardService } from "@/app/api/dashboard/service/dashboard.service";
import { DashboardWorkspace } from "@/components/features/dashboard/DashboardWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUserAccess } from "@/lib/auth/rbac";

async function DashboardContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  const initialData = await dashboardService.getSummary(access);

  return (
    <DashboardWorkspace
      initialData={initialData}
      hasAllUnitsAccess={access.hasAllUnitsAccess}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-9 w-56" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-72 rounded-xl" />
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
