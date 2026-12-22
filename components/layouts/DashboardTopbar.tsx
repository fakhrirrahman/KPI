"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Monitor } from "lucide-react";
import { ModeToggle } from "@/components/layouts/ModeToggle";
import { NotificationBell } from "@/components/layouts/NotificationBell";
import { useSidebar } from "@/components/ui/sidebar";

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": {
    title: "Ringkasan Eksekutif",
    subtitle: "Kinerja NSOC Service Delivery secara sekilas",
  },
  "/performance/l1": {
    title: "KPI Scorecard L1",
    subtitle: "Operasi Level-1: surveillance, event management, dan komplain bulanan",
  },
  "/performance/l2": {
    title: "KPI Scorecard L2",
    subtitle: "Operasi Level-2: incident, problem, analytics, dan pelaporan bulanan",
  },
  "/performance/trends": {
    title: "Trend & Heatmap",
    subtitle: "Tren kinerja departemen dan matriks pencapaian KPI bulanan",
  },
  "/kpi/entries": {
    title: "Input KPI",
    subtitle: "Pengisian realisasi aktual, skor, dan verifikasi bulanan",
  },
  "/kpi/master": {
    title: "Master KPI",
    subtitle: "Katalog metrik KPI, bobot, target, sumber data, dan tautan scoring",
  },
  "/kpi/scoring": {
    title: "Master Scoring",
    subtitle: "Skema penilaian, ambang batas tier, rasio skor, dan simulator perhitungan",
  },
  "/coaching": {
    title: "Pembinaan SDM",
    subtitle: "Data anggota, coaching, konseling, dan tindakan disiplin terhubung ke KPI",
  },
  "/units": {
    title: "Unit & Grup",
    subtitle: "Struktur grup layanan dan unit operasional L1 / L2",
  },
  "/periods": {
    title: "Periode",
    subtitle: "Pengelolaan periode pelaporan dan status kunci verifikasi",
  },
  "/audit-logs": {
    title: "Audit Log",
    subtitle: "Riwayat perubahan data KPI, pengguna, dan konfigurasi",
  },
  "/users": {
    title: "Manajemen Pengguna",
    subtitle: "Kelola akses personel ke pusat kendali NSOC PULSE",
  },
  "/roles": {
    title: "Peran & Akses",
    subtitle: "Matriks hak akses berbasis peran dan cakupan unit",
  },
  "/settings": {
    title: "Pengaturan",
    subtitle: "Preferensi tampilan dan informasi sistem NSOC PULSE",
  },
};

function resolveMeta(pathname: string): { title: string; subtitle: string } {
  if (PAGE_META[pathname]) return PAGE_META[pathname]!;
  const matchedKey = Object.keys(PAGE_META).find((k) =>
    pathname.startsWith(`${k}/`)
  );
  if (matchedKey) return PAGE_META[matchedKey]!;
  return {
    title: "NSOC PULSE",
    subtitle: "Pusat kendali pemantauan KPI & SLA",
  };
}

export function DashboardTopbar({
  canOpenWallboard = false,
  initialUnreadNotifications = 0,
}: {
  canOpenWallboard?: boolean;
  initialUnreadNotifications?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleSidebar, open, openMobile, isMobile } = useSidebar();
  const meta = resolveMeta(pathname);
  const isDashboard = pathname === "/dashboard";

  function handleOpenWallboard() {
    if (isDashboard) {
      window.dispatchEvent(new CustomEvent("pulse:open-wallboard"));
    } else {
      router.push("/dashboard?wallboard=1");
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-[68px] shrink-0 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-[10px] sm:gap-3.5 sm:px-7">
      <button
        type="button"
        onClick={toggleSidebar}
        aria-label="Buka atau tutup navigasi samping"
        aria-expanded={isMobile ? openMobile : open}
        title="Menu navigasi"
        className="grid size-11 shrink-0 place-items-center rounded-[10px] border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-10"
      >
        <Menu aria-hidden="true" className="size-[18px]" />
      </button>

      <div className="min-w-0 flex-1">
        {isDashboard ? (
          <h1 className="m-0 truncate text-lg leading-tight font-bold text-foreground sm:text-[20px]">
            {meta.title}
          </h1>
        ) : (
          <p className="m-0 truncate text-lg leading-tight font-bold text-foreground sm:text-[20px]">
            {meta.title}
          </p>
        )}
        <p className="m-0 truncate text-xs text-muted-foreground">
          {meta.subtitle}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <NotificationBell initialUnreadCount={initialUnreadNotifications} />
        <ModeToggle />
        {canOpenWallboard && (
          <button
            type="button"
            onClick={handleOpenWallboard}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-border bg-card px-3.5 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10 sm:px-4"
          >
            <Monitor aria-hidden="true" className="size-[18px]" />
            <span className="hidden sm:inline">Wallboard</span>
          </button>
        )}
      </div>
    </header>
  );
}
