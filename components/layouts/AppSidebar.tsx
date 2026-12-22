"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarRange,
  ClipboardCheck,
  HeartHandshake,
  History,
  Home,
  Layers,
  Layers2,
  LayoutGrid,
  LogOut,
  Monitor,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/layouts/BrandLogo";
import {
  PERMISSIONS,
  type PermissionCode,
  type ScorecardLevel,
} from "@/lib/auth/permissions";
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
  useSidebar,
} from "@/components/ui/sidebar";
import { toast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";

interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  permission?: PermissionCode;
  anyPermissions?: readonly PermissionCode[];
  scorecardLevel?: ScorecardLevel;
  action?: "wallboard";
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Ringkasan",
    items: [
      {
        title: "Ringkasan Eksekutif",
        href: "/dashboard",
        icon: Home,
      },
      {
        title: "Wallboard",
        href: "/dashboard?wallboard=1",
        icon: Monitor,
        permission: PERMISSIONS.REPORTS_READ,
        action: "wallboard",
      },
    ],
  },
  {
    label: "Performance",
    items: [
      {
        title: "KPI Scorecard L1",
        href: "/performance/l1",
        icon: Layers,
        scorecardLevel: "L1",
      },
      {
        title: "KPI Scorecard L2",
        href: "/performance/l2",
        icon: Layers2,
        scorecardLevel: "L2",
      },
      {
        title: "Trend & Heatmap",
        href: "/performance/trends",
        icon: LayoutGrid,
        anyPermissions: [PERMISSIONS.REPORTS_READ, PERMISSIONS.KPI_ENTRY_READ],
      },
    ],
  },
  {
    label: "Input & Master KPI",
    items: [
      {
        title: "Input KPI",
        href: "/kpi/entries",
        icon: ClipboardCheck,
        permission: PERMISSIONS.KPI_ENTRY_READ,
      },
      {
        title: "Master KPI",
        href: "/kpi/master",
        icon: Layers,
        permission: PERMISSIONS.KPI_DEFINITION_READ,
      },
      {
        title: "Master Scoring",
        href: "/kpi/scoring",
        icon: SlidersHorizontal,
        permission: PERMISSIONS.KPI_DEFINITION_READ,
      },
    ],
  },
  {
    label: "SDM",
    items: [
      {
        title: "Pembinaan SDM",
        href: "/coaching",
        icon: HeartHandshake,
        permission: PERMISSIONS.COACHING_READ,
      },
    ],
  },
  {
    label: "Organisasi & Periode",
    items: [
      {
        title: "Unit & Grup",
        href: "/units",
        icon: Building2,
        permission: PERMISSIONS.UNITS_READ,
      },
      {
        title: "Periode",
        href: "/periods",
        icon: CalendarRange,
        permission: PERMISSIONS.PERIODS_READ,
      },
    ],
  },
  {
    label: "Data & Admin",
    items: [
      {
        title: "Audit Log",
        href: "/audit-logs",
        icon: History,
        permission: PERMISSIONS.AUDIT_LOG_READ,
      },
      {
        title: "Manajemen Pengguna",
        href: "/users",
        icon: Users,
        permission: PERMISSIONS.USERS_READ,
      },
      {
        title: "Peran & Akses",
        href: "/roles",
        icon: ShieldCheck,
        permission: PERMISSIONS.ROLES_READ,
      },
    ],
  },
  {
    label: "Akun",
    items: [
      {
        title: "Pengaturan",
        href: "/settings",
        icon: Settings,
      },
    ],
  },
];

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  permissions?: readonly string[];
  isSuperadmin?: boolean;
  scorecardLevels?: readonly ScorecardLevel[];
  pendingCoachingApprovals?: number;
  userName?: string;
  userRoleLabel?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NS";
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function AppSidebar({
  permissions = [],
  isSuperadmin = false,
  scorecardLevels = [],
  pendingCoachingApprovals = 0,
  userName = "Pengguna",
  userRoleLabel = "Operator",
  ...props
}: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { setOpenMobile } = useSidebar();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const canApproveCoaching =
    isSuperadmin || permissions.includes(PERMISSIONS.COACHING_APPROVE);

  useRealtimeSync(
    canApproveCoaching ? ["coaching", "user-access"] : ["user-access"],
    () => {
      router.refresh();
    },
    { debounceMs: 250 }
  );

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (isSuperadmin) return true;
        if (item.scorecardLevel) {
          return scorecardLevels.includes(item.scorecardLevel);
        }
        if (item.anyPermissions && item.anyPermissions.length > 0) {
          return item.anyPermissions.some((code) => permissions.includes(code));
        }
        if (!item.permission) return true;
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
        description: "Kamu telah keluar dari sesi NSOC PULSE.",
        type: "info",
      });
      router.push("/");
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

  function handleWallboardClick() {
    setOpenMobile(false);
    if (pathname === "/dashboard") {
      window.dispatchEvent(new CustomEvent("pulse:open-wallboard"));
    } else {
      router.push("/dashboard?wallboard=1");
    }
  }

  const initials = getInitials(userName);

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-sidebar-border bg-sidebar"
      {...props}
    >
      <SidebarHeader className="pulse-sb-head h-[68px] shrink-0 justify-center gap-0 border-b border-white/10 p-0">
        <Link
          href="/dashboard"
          prefetch={false}
          onClick={() => setOpenMobile(false)}
          aria-label="Beranda NSOC PULSE"
          className="relative z-10 flex h-full items-center px-[18px] group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2"
        >
          <BrandLogo
            size="sm"
            inverted
            showSubtitle={false}
            className="group-data-[collapsible=icon]:hidden"
          />
          <BrandLogo
            size="sm"
            inverted
            collapsed
            className="hidden group-data-[collapsible=icon]:flex"
          />
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-3 py-3.5 group-data-[collapsible=icon]:px-2">
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.label} className="p-0 pb-2">
            <SidebarGroupLabel className="h-auto px-3 pt-3 pb-1.5 text-[10.5px] font-semibold tracking-[1.2px] text-muted-foreground uppercase group-data-[collapsible=icon]:hidden">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const isActive =
                    !item.action &&
                    (pathname === item.href ||
                      pathname.startsWith(`${item.href}/`));

                  if (item.action === "wallboard") {
                    return (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          type="button"
                          onClick={handleWallboardClick}
                          tooltip={item.title}
                          className="h-11 rounded-[10px] px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                        >
                          <item.icon aria-hidden="true" className="size-[18px]" />
                          <span>{item.title}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  }

                  const badgeCount =
                    item.href === "/coaching" && pendingCoachingApprovals > 0
                      ? pendingCoachingApprovals
                      : 0;

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={item.href}
                            prefetch={false}
                            onClick={() => setOpenMobile(false)}
                          />
                        }
                        isActive={isActive}
                        tooltip={
                          badgeCount > 0
                            ? `${item.title} (${badgeCount} menunggu persetujuan)`
                            : item.title
                        }
                        className="relative h-11 rounded-[10px] px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted hover:text-foreground data-[active=true]:bg-[var(--pulse-bad-bg)] data-[active=true]:font-semibold data-[active=true]:text-[var(--pulse-bad-text)] before:absolute before:inset-y-2 before:-left-3 before:w-1 before:rounded-r-sm before:bg-[var(--pulse-red)] before:opacity-0 data-[active=true]:before:opacity-100 sm:h-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:before:-left-2"
                      >
                        <item.icon aria-hidden="true" className="size-[18px]" />
                        <span className="truncate">{item.title}</span>
                        {badgeCount > 0 && (
                          <>
                            <span
                              aria-label={`${badgeCount} menunggu persetujuan`}
                              className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--pulse-red)] px-1.5 py-0.5 font-mono text-[10.5px] leading-none font-bold text-white tabular-nums group-data-[collapsible=icon]:hidden"
                            >
                              {badgeCount > 99 ? "99+" : badgeCount}
                            </span>
                            <span
                              aria-hidden="true"
                              className="absolute top-2 right-2 hidden size-2 rounded-full bg-[var(--pulse-red)] group-data-[collapsible=icon]:block"
                            />
                          </>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3.5">
        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-2">
          <Link
            href="/settings"
            prefetch={false}
            onClick={() => setOpenMobile(false)}
            title="Pengaturan akun & ganti password"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] p-1 -m-1 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:flex-none"
          >
            <div
              aria-hidden="true"
              className="grid size-[38px] shrink-0 place-items-center rounded-full bg-[image:var(--pulse-grad)] text-xs font-bold text-white"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <div className="truncate text-[13px] font-bold text-foreground">
                {userName}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {userRoleLabel}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            aria-label="Keluar dari akun"
            title={isLoggingOut ? "Memproses keluar..." : "Keluar"}
            className="grid size-11 shrink-0 place-items-center rounded-[10px] border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:size-10"
          >
            <LogOut aria-hidden="true" className="size-[18px]" />
          </button>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
