"use client";

import * as React from "react";
import { Eye, History, MoreHorizontal, RefreshCw } from "lucide-react";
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
  CardHeader,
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
import { toast } from "@/components/ui/toast";

interface AuditLogsWorkspaceProps {
  initialLogs: AuditLogDto[];
  periods: PeriodDto[];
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

export function AuditLogsWorkspace({
  initialLogs,
  periods,
}: AuditLogsWorkspaceProps) {
  const [logs, setLogs] = React.useState<AuditLogDto[]>(initialLogs);
  const [periodId, setPeriodId] = React.useState("");
  const [entityType, setEntityType] = React.useState("");
  const [action, setAction] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [selectedLog, setSelectedLog] = React.useState<AuditLogDto | null>(null);

  async function loadLogs(next: {
    periodId: string;
    entityType: string;
    action: string;
  }) {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (next.periodId) qs.set("periodId", next.periodId);
      if (next.entityType) qs.set("entityType", next.entityType);
      if (next.action) qs.set("action", next.action);

      const url = qs.toString()
        ? `/api/audit-logs?${qs.toString()}`
        : "/api/audit-logs";
      const res = await fetch(url);
      const json = (await res.json()) as {
        ok: boolean;
        data?: AuditLogDto[];
        error?: { message?: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || "Gagal memuat audit log.");
      }
      setLogs(json.data);
    } catch (error) {
      toast.add({
        title: "Gagal memuat audit log",
        description:
          error instanceof Error ? error.message : "Terjadi kesalahan.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  function applyFilter(patch: Partial<{
    periodId: string;
    entityType: string;
    action: string;
  }>) {
    const next = {
      periodId: patch.periodId ?? periodId,
      entityType: patch.entityType ?? entityType,
      action: patch.action ?? action,
    };
    setPeriodId(next.periodId);
    setEntityType(next.entityType);
    setAction(next.action);
    void loadLogs(next);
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

        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadLogs({ periodId, entityType, action })}
          disabled={loading}
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="size-4" />
              Riwayat Aktivitas ({logs.length})
            </CardTitle>
            <CardDescription>
              Klik tombol detail untuk melihat perbandingan nilai sebelum dan
              sesudah perubahan.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={periodId || "all"}
              onValueChange={(v) =>
                applyFilter({ periodId: !v || v === "all" ? "" : v })
              }
            >
              <SelectTrigger className="w-40">
                <SelectValue>
                  {periodId
                    ? (periods.find((p) => String(p.id) === periodId)?.label ??
                      "Periode")
                    : "Semua Periode"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Semua Periode</SelectItem>
                {periods.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={entityType || "all"}
              onValueChange={(v) =>
                applyFilter({ entityType: !v || v === "all" ? "" : v })
              }
            >
              <SelectTrigger className="w-36">
                <SelectValue>{entityType || "Semua Entitas"}</SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Semua Entitas</SelectItem>
                <SelectItem value="KpiEntry">KpiEntry</SelectItem>
                <SelectItem value="KpiDefinition">KpiDefinition</SelectItem>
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
              <SelectTrigger className="w-36">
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
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Aktor</TableHead>
                  <TableHead>Aksi</TableHead>
                  <TableHead>Entitas</TableHead>
                  <TableHead>Field Berubah</TableHead>
                  <TableHead>Alasan</TableHead>
                  <TableHead className="w-20 text-right">Detail</TableHead>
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
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {new Date(log.occurredAt).toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">
                          {log.actorName}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {log.actorRole}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={actionVariant(log.action)}
                          className="font-mono text-xs"
                        >
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {log.entityType}#{log.entityId}
                      </TableCell>
                      <TableCell className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                        {Array.isArray(log.changedFields)
                          ? log.changedFields.join(", ")
                          : "-"}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs">
                        {log.reason ?? "-"}
                      </TableCell>
                      <TableCell className="text-right">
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
