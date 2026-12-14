"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarRange,
  ClipboardCheck,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/layouts/BrandLogo";
import { PERMISSIONS, type PermissionCode } from "@/lib/auth/permissions";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { toast } from "@/components/ui/toast";

interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  permission?: PermissionCode;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "KPI Workspace",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
      {
        title: "Input KPI",
        href: "/kpi/entries",
        icon: ClipboardCheck,
        permission: PERMISSIONS.KPI_ENTRY_READ,
      },
      {
        title: "Master KPI",
        href: "/kpi/master",
        icon: ListChecks,
        permission: PERMISSIONS.KPI_DEFINITION_READ,
      },
    ],
  },
  {
    label: "Organisasi & Periode",
    items: [
      {
        title: "Units & Groups",
        href: "/units",
        icon: Building2,
        permission: PERMISSIONS.UNITS_READ,
      },
      {
        title: "Periods",
        href: "/periods",
        icon: CalendarRange,
        permission: PERMISSIONS.PERIODS_READ,
      },
    ],
  },
  {
    label: "Administrasi",
    items: [
      {
        title: "Audit Log",
        href: "/audit-logs",
        icon: History,
        permission: PERMISSIONS.AUDIT_LOG_READ,
      },
      {
        title: "Users",
        href: "/users",
        icon: Users,
        permission: PERMISSIONS.USERS_READ,
      },
      {
        title: "Roles & Access",
        href: "/roles",
        icon: ShieldCheck,
        permission: PERMISSIONS.ROLES_READ,
      },
      {
        title: "Settings",
        href: "/settings",
        icon: Settings,
        permission: PERMISSIONS.SETTINGS_READ,
      },
    ],
  },
];

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  permissions?: readonly string[];
  isSuperadmin?: boolean;
}

export function AppSidebar({
  permissions = [],
  isSuperadmin = false,
  ...props
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!item.permission || isSuperadmin) return true;
        return permissions.includes(item.permission);
      }),
    }))
    .filter((group) => group.items.length > 0);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.add({
        title: "Logout berhasil",
        description: "Kamu telah keluar dari sesi.",
        type: "info",
      });
      router.push("/login");
      router.refresh();
    } catch {
      toast.add({
        title: "Gagal logout",
        description: "Silakan coba lagi.",
        type: "error",
      });
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/dashboard" />}
              className="h-11 gap-2.5 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
              tooltip="NSOC KPI Monitoring"
            >
              <BrandLogo
                className="h-8 group-data-[collapsible=icon]:h-7 group-data-[collapsible=icon]:w-7"
                imageClassName="h-11 group-data-[collapsible=icon]:h-6"
              />
              <span
                aria-hidden="true"
                className="h-5 w-px shrink-0 bg-sidebar-border group-data-[collapsible=icon]:hidden"
              />
              <span className="truncate text-sm font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
                KPI Monitoring
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} />}
                        isActive={isActive}
                        tooltip={item.title}
                        className="relative data-[active=true]:font-semibold data-[active=true]:text-sidebar-primary before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-sidebar-primary before:opacity-0 data-[active=true]:before:opacity-100"
                      >
                        <item.icon aria-hidden="true" />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              disabled={isLoggingOut}
              tooltip="Logout"
            >
              <LogOut aria-hidden="true" />
              <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
