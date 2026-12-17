import { Suspense } from "react";
import { redirect } from "next/navigation";
import { paginateItems } from "@/app/api/_http/pagination";
import { auditLogService } from "@/app/api/audit-logs/service/audit-log.service";
import { periodService } from "@/app/api/periods/service/period.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { AuditLogsWorkspace } from "@/components/features/audit-logs/AuditLogsWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function AuditLogsContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.AUDIT_LOG_READ)) {
    return <AccessDenied permission={PERMISSIONS.AUDIT_LOG_READ} />;
  }

  const [allLogs, periods] = await Promise.all([
    auditLogService.list(),
    periodService.list(),
  ]);

  const { items: logs, pagination } = paginateItems(allLogs, {
    isPaginated: true,
    page: 1,
    pageSize: 10,
  });

  return (
    <AuditLogsWorkspace
      initialLogs={logs}
      initialPagination={pagination}
      periods={periods}
    />
  );
}

function AuditLogsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<AuditLogsSkeleton />}>
      <AuditLogsContent />
    </Suspense>
  );
}
