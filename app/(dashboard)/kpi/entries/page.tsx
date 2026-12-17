import { Suspense } from "react";
import { redirect } from "next/navigation";
import { kpiDefinitionService } from "@/app/api/kpi-definitions/service/kpi-definition.service";
import { kpiEntryService } from "@/app/api/kpi-entries/service/kpi-entry.service";
import { periodService } from "@/app/api/periods/service/period.service";
import { unitService } from "@/app/api/units/service/unit.service";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { KpiEntriesWorkspace } from "@/components/features/kpi/KpiEntriesWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

interface KpiEntriesPageProps {
  searchParams: Promise<{ unitId?: string; periodId?: string }>;
}

async function KpiEntriesContent({ searchParams }: KpiEntriesPageProps) {
  const [access, resolvedParams] = await Promise.all([
    getCurrentUserAccess(),
    searchParams,
  ]);
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.KPI_ENTRY_READ)) {
    return <AccessDenied permission={PERMISSIONS.KPI_ENTRY_READ} />;
  }

  const requestedPeriodId = resolvedParams.periodId
    ? Number(resolvedParams.periodId)
    : null;
  const requestedUnitId = resolvedParams.unitId
    ? Number(resolvedParams.unitId)
    : null;

  const [periods, units, definitions] = await Promise.all([
    periodService.list().catch(() => []),
    unitService.list(access).catch(() => []),
    kpiDefinitionService.list(access, { activeOnly: true }).catch(() => []),
  ]);

  let initialEntries: Awaited<ReturnType<typeof kpiEntryService.list>> = [];

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const initialPeriod =
    periods.find((p) => p.id === requestedPeriodId) ??
    periods.find((p) => p.year === currentYear && p.month === currentMonth) ??
    periods.find((p) => p.year === currentYear && p.status === "OPEN") ??
    periods.find((p) => p.status === "OPEN") ??
    periods[0] ??
    null;

  const initialUnit =
    units.find((u) => u.id === requestedUnitId) ?? units[0] ?? null;

  if (initialPeriod && initialUnit) {
    try {
      initialEntries = await kpiEntryService.list(access, {
        periodId: initialPeriod.id,
        unitId: initialUnit.id,
      });
    } catch {
      initialEntries = [];
    }
  }

  return (
    <KpiEntriesWorkspace
      periods={periods}
      units={units}
      definitions={definitions}
      initialEntries={initialEntries}
      initialPeriodId={initialPeriod?.id ?? null}
      initialUnitId={initialUnit?.id ?? null}
      canCreateOrUpdate={
        hasPermission(access, PERMISSIONS.KPI_ENTRY_CREATE) ||
        hasPermission(access, PERMISSIONS.KPI_ENTRY_UPDATE)
      }
      canCheck={hasPermission(access, PERMISSIONS.KPI_ENTRY_CHECK)}
    />
  );
}

function KpiEntriesSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

export default function KpiEntriesPage({ searchParams }: KpiEntriesPageProps) {
  return (
    <Suspense fallback={<KpiEntriesSkeleton />}>
      <KpiEntriesContent searchParams={searchParams} />
    </Suspense>
  );
}
