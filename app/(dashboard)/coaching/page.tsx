import { Suspense } from "react";
import { redirect } from "next/navigation";
import { coachingService } from "@/app/api/coaching/service/coaching.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { CoachingWorkspace } from "@/components/features/coaching/CoachingWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import {
  getCurrentUserAccess,
  hasAnyPermission,
  hasPermission,
} from "@/lib/auth/rbac";

async function CoachingContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (
    !hasAnyPermission(access, [
      PERMISSIONS.COACHING_READ,
      PERMISSIONS.PERSONNEL_READ,
    ])
  ) {
    return <AccessDenied permission={PERMISSIONS.COACHING_READ} />;
  }

  const initialData = await coachingService.getWorkspaceData(access);
  return (
    <CoachingWorkspace
      initialData={initialData}
      canExport={hasPermission(access, PERMISSIONS.REPORTS_EXPORT)}
    />
  );
}

function CoachingSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
      </div>
      <Skeleton className="h-[420px] w-full rounded-[14px]" />
    </div>
  );
}

export default function CoachingPage() {
  return (
    <Suspense fallback={<CoachingSkeleton />}>
      <CoachingContent />
    </Suspense>
  );
}
