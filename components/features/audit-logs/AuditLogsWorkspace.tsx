"use client";

import * as React from "react";
import { Download, Eye, History, MoreHorizontal, RefreshCw } from "lucide-react";
import type { PaginationMeta } from "@/app/api/_http/pagination";
import type { AuditLogDto } from "@/app/api/audit-logs/payload/audit-log.payload";
import type { PeriodDto } from "@/app/api/periods/payload/period.payload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/ui/table-pagination";
import { toast } from "@/components/ui/toast";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { downloadCsvFile } from "@/lib/csv";

interface AuditLogsWorkspaceProps {
  initialLogs: AuditLogDto[];
  initialPagination: PaginationMeta;
  periods: PeriodDto[];
  canExport?: boolean;
}

function actionVariant(
  action: string
): "default" | "secondary" | "destructive" | "outline" {
  if (action === "DELETE" || action === "REVISION") return "destructive";
  if (action === "CHECK" || action === "CREATE" || action === "IMPORT") {
    return "default";
  }
  return "secondary";
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function AuditLogsWorkspace({
  initialLogs,
  initialPagination,
  periods,
  canExport = false,
}: AuditLogsWorkspaceProps) {
  const [exporting, setExporting] = React.useState(false);
  const [logs, setLogs] = React.useState<AuditLogDto[]>(initialLogs);
  const [pagination, setPagination] =
    React.useState<PaginationMeta>(initialPagination);
  const [periodYear, setPeriodYear] = React.useState("all");
  const [periodId, setPeriodId] = React.useState("");
  const [entityType, setEntityType] = React.useState("");
  const [action, setAction] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [selectedLog, setSelectedLog] = React.useState<AuditLogDto | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const cacheRef = React.useRef<
    Map<string, { items: AuditLogDto[]; pagination: PaginationMeta }>
  >(
    new Map([
      [
        `page=${initialPagination.page}&pageSize=${initialPagination.pageSize}`,
        { items: initialLogs, pagination: initialPagination },
      ],
    ])
  );

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function loadLogs(
    next: {
      periodId: string;
      entityType: string;
      action: string;
      page: number;
      pageSize: number;
    },
    force = false
  ) {
    const qs = new URLSearchParams();
    qs.set("page", String(next.page));
    qs.set("pageSize", String(next.pageSize));
    if (next.periodId) qs.set("periodId", next.periodId);
    if (next.entityType) qs.set("entityType", next.entityType);
    if (next.action) qs.set("action", next.action);

    const cacheKey = qs.toString();
    if (!force) {
      const cached = cacheRef.current.get(cacheKey);
      if (cached) {
        abortRef.current?.abort();
        setLogs(cached.items);
        setPagination(cached.pagination);
        return;
      }
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await fetch(`/api/audit-logs?${cacheKey}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AuditLogDto[];
        meta?: { pagination?: PaginationMeta };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal memuat audit log.");
      }
      const nextPagination = json.meta?.pagination ?? pagination;
      cacheRef.current.set(cacheKey, {
        items: json.data,
        pagination: nextPagination,
      });
      setLogs(json.data);
      if (json.meta?.pagination) {
        setPagination(json.meta.pagination);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      toast.add({
        title: "Gagal memuat audit log",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }

  function applyFilter(patch: Partial<{
    periodId: string;
    entityType: string;
    action: string;
    page: number;
    pageSize: number;
  }>) {
    const isFilterChange =
      patch.periodId !== undefined ||
      patch.entityType !== undefined ||
      patch.action !== undefined ||
      patch.pageSize !== undefined;
    const next = {
      periodId: patch.periodId ?? periodId,
      entityType: patch.entityType ?? entityType,
      action: patch.action ?? action,
      page: patch.page ?? (isFilterChange ? 1 : pagination.page),
      pageSize: patch.pageSize ?? pagination.pageSize,
    };
    setPeriodId(next.periodId);
    setEntityType(next.entityType);
    setAction(next.action);
    void loadLogs(next);
  }

  useRealtimeSync(
    [
      "kpi-entries",
      "kpi-definitions",
      "scoring-schemes",
      "coaching",
      "personnel",
      "units",
      "unit-groups",
      "periods",
      "user-access",
    ],
    () => {
      cacheRef.current.clear();
      void loadLogs(
        {
          periodId,
          entityType,
          action,
          page: pagination.page,
          pageSize: pagination.pageSize,
        },
        true
      );
    }
  );

  async function handleExportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      const qs = new URLSearchParams();
      if (periodId) qs.set("periodId", periodId);
      if (entityType) qs.set("entityType", entityType);
      if (action) qs.set("action", action);
      qs.set("page", "1");
      qs.set("pageSize", "100");

      const res = await fetch(`/api/audit-logs?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: AuditLogDto[];
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal mengekspor audit log.");
      }

      if (json.data.length === 0) {
        toast.add({ title: "Tidak ada data audit log untuk diekspor", type: "info" });
        return;
      }

      const periodLabelById = new Map(periods.map((p) => [p.id, p.label]));
      const rows = json.data.map((log) => [
        log.id,
        new Date(log.occurredAt).toLocaleString("id-ID"),
        log.actorName,
        log.actorRole,
        log.action,
        log.entityType,
        log.entityId,
        log.periodId ? (periodLabelById.get(log.periodId) ?? log.periodId) : "-",
        log.reason ?? "",
        log.ipAddress ?? "",
      ]);

      downloadCsvFile(
        `audit-log-nsoc-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          "ID",
          "Waktu",
          "Aktor",
          "Peran",
          "Aksi",
          "Entitas",
          "ID Entitas",
          "Periode",
          "Alasan / Catatan",
          "IP Address",
        ],
        rows
      );

      toast.add({
        title: "Audit Log diekspor",
        description: `${rows.length} baris terbaru sesuai filter aktif berhasil diunduh.`,
        type: "success",
      });
    } catch (error) {
      toast.add({
        title: "Gagal mengekspor audit log",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Audit Log</h1>
          <p className="text-sm text-muted-foreground">
            Jejak perubahan data KPI, master unit, periode, dan verifikasi
            Admin (append-only).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <Button
              variant="outline"
              onClick={() => void handleExportCsv()}
              disabled={exporting || loading}
              className="h-10 rounded-[10px] px-3.5 text-xs font-medium"
            >
              <Download aria-hidden="true" className="size-4" />
              <span>{exporting ? "Mengekspor..." : "Export CSV"}</span>
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              cacheRef.current.clear();
              void loadLogs(
                {
                  periodId,
                  entityType,
                  action,
                  page: pagination.page,
                  pageSize: pagination.pageSize,
                },
                true
              );
            }}
            disabled={loading}
            className="h-10 rounded-[10px] px-3.5 text-xs font-medium"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <Card className="pulse-card overflow-hidden border-border py-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:px-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <History aria-hidden="true" className="size-4" />
              Riwayat Aktivitas ({pagination.total})
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              Klik tombol detail untuk melihat perbandingan nilai sebelum dan
              sesudah perubahan.
            </CardDescription>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
            {(() => {
              const years = Array.from(
                new Set(periods.map((p) => p.year))
              ).sort((a, b) => b - a);
              const yearPeriods =
                periodYear === "all"
                  ? []
                  : periods
                      .filter((p) => String(p.year) === periodYear)
                      .sort((a, b) => a.month - b.month);
              const activePeriod = periods.find(
                (p) => String(p.id) === periodId
              );

              return (
                <>
                  <Select
                    value={periodYear}
                    onValueChange={(v) => {
                      const nextYr = v ?? "all";
                      setPeriodYear(nextYr);
                      if (nextYr === "all") {
                        applyFilter({ periodId: "" });
                      } else {
                        const firstInYr = periods
                          .filter((p) => String(p.year) === nextYr)
                          .sort((a, b) => a.month - b.month)[0];
                        applyFilter({
                          periodId: firstInYr ? String(firstInYr.id) : "",
                        });
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter tahun audit"
                      className="h-10 w-32 rounded-[10px]"
                    >
                      <SelectValue>
                        {periodYear === "all" ? "Semua Tahun" : periodYear}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="all">Semua Tahun</SelectItem>
                      {years.map((yr) => (
                        <SelectItem key={yr} value={String(yr)}>
                          {yr}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {periodYear !== "all" && (
                    <Select
                      value={periodId || "all"}
                      onValueChange={(v) =>
                        applyFilter({ periodId: !v || v === "all" ? "" : v })
                      }
                    >
                      <SelectTrigger
                        aria-label="Filter bulan audit"
                        className="h-10 w-36 rounded-[10px]"
                      >
                        <SelectValue>
                          {activePeriod
                            ? (MONTH_NAMES_ID[activePeriod.month - 1] ??
                              activePeriod.label)
                            : "Semua Bulan"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        <SelectItem value="all">Semua Bulan</SelectItem>
                        {yearPeriods.map((p) => (
                          <SelectItem key={p.id} value={String(p.id)}>
                            {MONTH_NAMES_ID[p.month - 1] ?? p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </>
              );
            })()}

            <Select
              value={entityType || "all"}
              onValueChange={(v) =>
                applyFilter({ entityType: !v || v === "all" ? "" : v })
              }
            >
              <SelectTrigger
                aria-label="Filter entitas audit"
                className="h-10 w-44 rounded-[10px]"
              >
                <SelectValue>{entityType || "Semua Entitas"}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Semua Entitas</SelectItem>
                <SelectItem value="KpiEntry">KpiEntry</SelectItem>
                <SelectItem value="KpiDefinition">KpiDefinition</SelectItem>
                <SelectItem value="ScoringScheme">ScoringScheme</SelectItem>
                <SelectItem value="Period">Period</SelectItem>
                <SelectItem value="Unit">Unit</SelectItem>
                <SelectItem value="UnitGroup">UnitGroup</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={action || "all"}
              onValueChange={(v) =>
                applyFilter({ action: !v || v === "all" ? "" : v })
              }
            >
              <SelectTrigger
                aria-label="Filter aksi audit"
                className="h-10 w-36 rounded-[10px]"
              >
                <SelectValue>{action || "Semua Aksi"}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Semua Aksi</SelectItem>
                <SelectItem value="CREATE">CREATE</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="CHECK">CHECK</SelectItem>
                <SelectItem value="REVISION">REVISION</SelectItem>
                <SelectItem value="LOCK">LOCK</SelectItem>
                <SelectItem value="UNLOCK">UNLOCK</SelectItem>
                <SelectItem value="IMPORT">IMPORT</SelectItem>
                <SelectItem value="DELETE">DELETE</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Waktu
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Aktor
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Aksi
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Entitas
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Field Berubah
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Alasan
                  </TableHead>
                  <TableHead className="w-20 px-4 py-3.5 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Detail
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Belum ada catatan audit log pada filter ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {new Date(log.occurredAt).toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <div className="text-sm font-medium">
                          {log.actorName}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {log.actorRole}
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Badge
                          variant={actionVariant(log.action)}
                          className="font-mono text-xs"
                        >
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 font-mono text-xs">
                        {log.entityType}#{log.entityId}
                      </TableCell>
                      <TableCell className="max-w-xs truncate px-4 py-3.5 font-mono text-xs text-muted-foreground">
                        {Array.isArray(log.changedFields)
                          ? log.changedFields.join(", ")
                          : "-"}
                      </TableCell>
                      <TableCell className="max-w-xs truncate px-4 py-3.5 text-xs">
                        {log.reason ?? "-"}
                      </TableCell>
                      <TableCell className="px-4 py-3.5 pr-5 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Aksi audit ${log.id}`}
                              />
                            }
                          >
                            <MoreHorizontal
                              aria-hidden="true"
                              className="size-4"
                            />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onClick={() => setSelectedLog(log)}
                            >
                              <Eye aria-hidden="true" />
                              Lihat Detail
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            totalPages={pagination.totalPages}
            loading={loading}
            itemLabel="aktivitas"
            onPageChange={(nextPage) => applyFilter({ page: nextPage })}
            onPageSizeChange={(nextSize) => applyFilter({ pageSize: nextSize })}
          />
        </CardContent>
      </Card>

      <Dialog
        open={selectedLog !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Detail Audit #{selectedLog?.id} ({selectedLog?.action})
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selectedLog?.entityType}#{selectedLog?.entityId} ·{" "}
              {selectedLog?.actorName} ({selectedLog?.actorRole}) · IP:{" "}
              {selectedLog?.ipAddress ?? "-"}
            </DialogDescription>
          </DialogHeader>

          {selectedLog && (
            <div className="grid gap-4">
              {selectedLog.reason && (
                <div className="rounded-md bg-muted p-3 text-xs">
                  <strong>Alasan:</strong> {selectedLog.reason}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-xs font-semibold text-muted-foreground">
                    oldValues
                  </div>
                  <pre className="max-h-64 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs">
                    {JSON.stringify(selectedLog.oldValues, null, 2)}
                  </pre>
                </div>
                <div>
                  <div className="mb-1 text-xs font-semibold text-muted-foreground">
                    newValues
                  </div>
                  <pre className="max-h-64 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs">
                    {JSON.stringify(selectedLog.newValues, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="font-mono text-[11px] text-muted-foreground">
                requestId: {selectedLog.requestId ?? "-"}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
