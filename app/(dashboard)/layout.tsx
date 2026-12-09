import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/layouts/AppSidebar";
import { ModeToggle } from "@/components/layouts/ModeToggle";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { getCurrentUserAccess } from "@/lib/auth/rbac";

async function AuthenticatedShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  const roleLabels =
    access.roles.length > 0
      ? access.roles.map((r) => r.name).join(", ")
      : "No Role";

  return (
    <SidebarProvider>
      <AppSidebar
        permissions={access.permissions}
        isSuperadmin={access.isSuperadmin}
      />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {access.name ?? access.email} ({roleLabels})
            </span>
            <ModeToggle />
          </div>
        </header>
        <main className="flex flex-1 flex-col gap-4 p-6">{children}</main>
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
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat sesi...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
