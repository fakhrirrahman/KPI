"use client";

import * as React from "react";
import Link from "next/link";
import { Activity, ClipboardCheck, FileText, X } from "lucide-react";
import type { DashboardWatchlistItem } from "@/app/api/dashboard/service/dashboard.service";

interface KpiDetailDrawerProps {
  item: DashboardWatchlistItem | null;
  canInputKpi?: boolean;
  onClose: () => void;
}

function statusChipInfo(status: string): { label: string; cls: string } {
  switch (status) {
    case "ACHIEVED":
      return { label: "Tercapai", cls: "pulse-chip-ok" };
    case "NOT_ACHIEVED":
      return { label: "Tidak tercapai", cls: "pulse-chip-bad" };
    case "NA":
      return { label: "Tanpa data", cls: "pulse-chip-na" };
    default:
      return { label: "Di bawah target", cls: "pulse-chip-warn" };
  }
}

export function KpiDetailDrawer({
  item,
  canInputKpi = false,
  onClose,
}: KpiDetailDrawerProps) {
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    if (!item) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const chip = statusChipInfo(item.achievementStatus);
  const editHref = `/kpi/entries?unitId=${item.unitId}&periodId=${item.periodId}`;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kpi-drawer-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#0A0C13]/45 transition-opacity"
      />

      <aside className="relative z-10 flex h-full w-full max-w-[620px] flex-col bg-background shadow-[-12px_0_40px_rgba(0,0,0,0.22)]">
        {/* Crimson Gradient Header */}
        <div className="flex items-start justify-between gap-3 bg-[image:var(--pulse-grad)] px-5 py-5 text-white sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-white/18 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                {item.code}
              </span>
              <span className="rounded-md bg-white/18 px-2 py-0.5 text-[11px] font-medium text-white">
                {item.unitName}
              </span>
              <span className="rounded-md bg-white/18 px-2 py-0.5 text-[11px] font-medium text-white">
                {item.scope}
              </span>
            </div>
            <h2
              id="kpi-drawer-title"
              className="mt-2 mb-0 text-lg leading-snug font-bold text-white"
            >
              {item.metric}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup detail KPI"
            className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X aria-hidden="true" className="size-[18px]" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-[12px] border border-border bg-card px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                Aktual ({item.periodLabel})
              </span>
              <b className="mt-0.5 block font-mono text-base font-bold text-foreground">
                {item.actualValue || "-"}
              </b>
            </div>
            <div className="rounded-[12px] border border-border bg-card px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                Target
              </span>
              <b className="mt-0.5 block text-base font-bold text-foreground">
                {item.target || "-"}
              </b>
            </div>
            <div className="rounded-[12px] border border-border bg-card px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                Bobot
              </span>
              <b className="mt-0.5 block font-mono text-base font-bold text-foreground">
                {item.weight}%
              </b>
            </div>
            <div className="rounded-[12px] border border-border bg-card px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                Skor Pencapaian
              </span>
              <b className="mt-0.5 block font-mono text-base font-bold text-foreground">
                {item.score.toFixed(1)}%
              </b>
            </div>
            <div className="rounded-[12px] border border-border bg-card px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                Level Unit
              </span>
              <b className="mt-0.5 block font-mono text-base font-bold text-foreground">
                {item.unitLevel}
              </b>
            </div>
            <div className="rounded-[12px] border border-border bg-card px-3 py-2.5">
              <span className="block text-[11px] text-muted-foreground">
                Verifikasi Admin
              </span>
              <b className="mt-0.5 block text-base font-bold text-foreground">
                {item.isChecked ? "Terverifikasi" : "Belum dicek"}
              </b>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className={`pulse-chip ${chip.cls}`}>{chip.label}</span>
            <span className="rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Layanan: {item.service}
            </span>
            <span className="rounded-md border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              Periode: {item.periodLabel}
            </span>
          </div>

          <div className="pulse-card mb-4 p-4">
            <h3 className="m-0 mb-2 flex items-center gap-2 text-[15px] font-semibold text-foreground">
              <Activity
                aria-hidden="true"
                className="size-4 text-[var(--pulse-red-text)]"
              />
              Ringkasan Pencapaian
            </h3>
            <p className="m-0 text-[13px] leading-relaxed text-foreground">
              Pada periode{" "}
              <strong className="font-semibold text-[var(--pulse-red-text)]">
                {item.periodLabel}
              </strong>
              , unit <strong>{item.unitName}</strong> mencatat nilai aktual{" "}
              <strong className="font-mono">{item.actualValue || "-"}</strong>{" "}
              dibanding target <strong>{item.target}</strong> dengan skor{" "}
              <strong className="font-mono">{item.score.toFixed(1)}%</strong> (
              {chip.label.toLowerCase()}).
            </p>
            {item.remark && (
              <p className="mt-2.5 mb-0 rounded-lg border border-border bg-muted p-3 text-xs leading-relaxed text-foreground">
                <strong className="font-semibold">Catatan:</strong>{" "}
                {item.remark}
              </p>
            )}
          </div>

          <div className="pulse-card mb-5 space-y-2.5 p-4 text-xs leading-relaxed text-foreground">
            <h3 className="m-0 flex items-center gap-2 text-[14px] font-semibold text-foreground">
              <FileText
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
              Definisi &amp; Kriteria KPI
            </h3>
            <p className="m-0">
              <strong className="text-muted-foreground">Deskripsi:</strong>{" "}
              {item.description || "Tidak ada deskripsi tambahan."}
            </p>
            <p className="m-0">
              <strong className="text-muted-foreground">Kriteria skor:</strong>{" "}
              {item.scoringCriteria || "Sesuai standar penilaian bobot unit."}
            </p>
            <p className="m-0">
              <strong className="text-muted-foreground">Unit &amp; Kode:</strong>{" "}
              {item.unitName} ({item.unitCode})
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-[10px] border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)]"
            >
              Tutup
            </button>
            {canInputKpi && (
              <Link
                href={editHref}
                onClick={onClose}
                className="pulse-btn-primary inline-flex h-10 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-medium transition-all"
              >
                <ClipboardCheck aria-hidden="true" className="size-4" />
                Perbarui di Input KPI
              </Link>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
