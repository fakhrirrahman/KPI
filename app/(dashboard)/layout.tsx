import * as React from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/layouts/AppSidebar";
import { DashboardTopbar } from "@/components/layouts/DashboardTopbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PERMISSIONS } from "@/lib/auth/permissions";
import {
  getAccessibleScorecardLevels,
  getCurrentUserAccess,
  hasPermission,
} from "@/lib/auth/rbac";
import { getCachedPendingCoachingApprovalsCount } from "@/lib/db/queries/master-cache";

async function AuthenticatedShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  const roleLabels =
    access.roles.length > 0
      ? access.roles.map((r) => r.name).join(", ")
      : "Operator";

  const canApproveCoaching = hasPermission(
    access,
    PERMISSIONS.COACHING_APPROVE
  );
  const pendingCoachingApprovals = canApproveCoaching
    ? await getCachedPendingCoachingApprovalsCount().catch(() => 0)
    : 0;

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "264px",
          "--sidebar-width-icon": "76px",
        } as React.CSSProperties
      }
    >
      <AppSidebar
        permissions={access.permissions}
        isSuperadmin={access.isSuperadmin}
        scorecardLevels={getAccessibleScorecardLevels(access)}
        pendingCoachingApprovals={pendingCoachingApprovals}
        userName={access.name ?? access.email}
        userRoleLabel={roleLabels}
      />
      <SidebarInset className="min-w-0 bg-background">
        <DashboardTopbar
          canOpenWallboard={hasPermission(access, PERMISSIONS.REPORTS_READ)}
        />
        <main className="flex flex-1 flex-col gap-5 px-4 pt-5 pb-12 sm:px-7 sm:pt-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
          Memuat sesi NSOC PULSE...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
