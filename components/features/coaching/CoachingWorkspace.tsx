"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  Filter,
  HeartHandshake,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Target,
  TrendingUp,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import type { CoachingCaseDto } from "@/app/api/coaching/payload/coaching.payload";
import type { CoachingWorkspaceData } from "@/app/api/coaching/service/coaching.service";
import type { PersonnelDto } from "@/app/api/personnel/payload/personnel.payload";
import {
  CoachingCaseDialog,
  type CoachingFormContext,
} from "@/components/features/coaching/CoachingCaseDialog";
import { PersonnelFormDialog } from "@/components/features/coaching/PersonnelFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
import { usePagination } from "@/hooks/use-pagination";
import {
  COACHING_ACCESS_MATRIX,
  COACHING_ERROR_CODES,
  COACHING_TYPES,
  coachingRoleLabel,
  coachingScopeDescription,
} from "@/lib/coaching/rules";

const CoachingCharts = dynamic(
  () =>
    import("@/components/features/coaching/CoachingCharts").then(
      (mod) => mod.CoachingCharts
    ),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[280px] w-full rounded-xl" />,
  }
);

type CoachingTabKey =
  | "people"
  | "dash"
  | "ext"
  | "appr"
  | "hist"
  | "mine"
  | "code"
  | "rules";

interface CoachingWorkspaceProps {
  initialData: CoachingWorkspaceData;
}

function statusChip(status: string) {
  switch (status) {
    case "WAIT_TL":
      return { label: "Waiting TL", cls: "pulse-chip-warn" };
    case "WAIT_APPROVAL":
      return { label: "Menunggu Persetujuan", cls: "pulse-chip-warn" };
    case "WAIT_COMMITMENT":
      return { label: "Menunggu Komitmen", cls: "pulse-chip-bad" };
    case "CLOSED":
      return { label: "Selesai", cls: "pulse-chip-good" };
    case "RECON":
      return { label: "Recon", cls: "pulse-chip-na" };
    default:
      return { label: status, cls: "pulse-chip-na" };
  }
}

function effectivenessChip(eff: CoachingCaseDto["effectiveness"]) {
  switch (eff) {
    case "IMPROVED":
      return { label: "KPI Membaik", cls: "pulse-chip-good" };
    case "NOT_IMPROVED":
      return { label: "Belum Membaik", cls: "pulse-chip-bad" };
    case "PENDING":
      return { label: "Menunggu Periode Berikut", cls: "pulse-chip-warn" };
    default:
      return { label: "N/A", cls: "pulse-chip-na" };
  }
}

function formatDateId(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function CoachingWorkspace({ initialData }: CoachingWorkspaceProps) {
  const [data, setData] = React.useState<CoachingWorkspaceData>(initialData);

  const availableTabs = React.useMemo<
    Array<{ key: CoachingTabKey; label: string; badge?: number }>
  >(() => {
    const r = data.actorRole;
    const nAppr = data.cases.filter(
      (c) =>
        c.status === "WAIT_APPROVAL" &&
        (r === "admin" || (r === "supervisor" && c.approverLevel === "SUPERVISOR"))
    ).length;
    const nTl = data.cases.filter((c) => c.status === "WAIT_TL").length;
    const nMineWait = data.cases.filter(
      (c) =>
        data.actorNik &&
        c.personnel.nik === data.actorNik &&
        c.status === "WAIT_COMMITMENT"
    ).length;

    const all: Array<{
      key: CoachingTabKey;
      label: string;
      roles: string[] | null;
      badge?: number;
    }> = [
      { key: "people", label: "Data Anggota", roles: ["admin", "supervisor", "tl"] },
      { key: "dash", label: "Dashboard SDM", roles: ["admin", "supervisor", "tl"] },
      {
        key: "ext",
        label: "Temuan Eksternal (NC)",
        roles: ["admin", "supervisor", "tl", "qc"],
        badge: data.canCreateCoaching && nTl > 0 ? nTl : undefined,
      },
      {
        key: "appr",
        label: "Persetujuan",
        roles: ["admin", "supervisor"],
        badge: nAppr > 0 ? nAppr : undefined,
      },
      { key: "hist", label: "History Pembinaan", roles: ["admin", "supervisor", "tl"] },
      {
        key: "mine",
        label: "Pembinaan Saya",
        roles: ["personel"],
        badge: nMineWait > 0 ? nMineWait : undefined,
      },
      { key: "code", label: "Kode Kategori", roles: null },
      { key: "rules", label: "Hak Akses", roles: null },
    ];

    const isSelfPersonnel = Boolean(
      data.actorNik && data.personnel.some((p) => p.nik === data.actorNik)
    );

    return all
      .filter(
        (t) =>
          t.roles === null ||
          t.roles.includes(r) ||
          (t.key === "mine" && isSelfPersonnel)
      )
      .map(({ key, label, badge }) => ({ key, label, badge }));
  }, [data]);

  const [activeTab, setActiveTab] = React.useState<CoachingTabKey>(() => {
    if (initialData.actorRole === "personel") return "mine";
    if (initialData.actorRole === "qc") return "ext";
    // Buka Data Anggota dulu jika anggota belum diinput agar bisa langsung tambah anggota
    return initialData.personnel.length === 0 ? "people" : "dash";
  });

  // Personnel filters
  const [peopleSearch, setPeopleSearch] = React.useState("");
  const [peopleUnitFilter, setPeopleUnitFilter] = React.useState("all");
  const [importingCsv, setImportingCsv] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // History filters
  const [histSearch, setHistSearch] = React.useState("");
  const [histType, setHistType] = React.useState("all");
  const [histStatus, setHistStatus] = React.useState("all");

  // Dialog states
  const [personDialogOpen, setPersonDialogOpen] = React.useState(false);
  const [editingPerson, setEditingPerson] = React.useState<PersonnelDto | null>(
    null
  );
  const [caseDialogOpen, setCaseDialogOpen] = React.useState(false);
  const [caseContext, setCaseContext] =
    React.useState<CoachingFormContext | null>(null);

  const leaderNameByNik = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const l of data.leaders) {
      m.set(l.nik, l.name);
    }
    return m;
  }, [data.leaders]);

  async function refreshWorkspace() {
    const res = await fetch("/api/coaching/workspace", { cache: "no-store" });
    const json = (await res.json()) as {
      ok: boolean;
      data?: CoachingWorkspaceData;
    };
    if (res.ok && json.ok && json.data) {
      setData(json.data);
    }
  }

  function openCaseModal(ctx: CoachingFormContext) {
    if (
      (ctx.mode === "create" || ctx.mode === "nc") &&
      data.personnel.length === 0
    ) {
      toast.add({
        title: "Belum ada data anggota",
        description:
          "Tambahkan data anggota terlebih dahulu di tab Data Anggota sebelum membuat pembinaan.",
        type: "info",
      });
      setActiveTab("people");
      return;
    }
    setCaseContext(ctx);
    setCaseDialogOpen(true);
  }

  function handleDownloadPersonnelTemplate() {
    const sampleUnit = data.units[0]?.code ?? "L1_NIM";
    const header = [
      "NIK",
      "Nama",
      "Jabatan",
      "Unit_Code",
      "Team_Leader_NIK",
      "Supervisor_NIK",
    ];
    const sample = [
      "920101",
      "Contoh Nama Engineer",
      "NOC Engineer L1",
      sampleUnit,
      "",
      data.actorRole === "supervisor" ? data.actorNik ?? "" : "",
    ];
    const csv = [header.join(","), sample.join(",")].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NSOC_PULSE_Template_Anggota.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportPersonnelFile(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImportingCsv(true);
    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        throw new Error(
          "File CSV kosong atau tidak memiliki baris data di bawah header."
        );
      }

      const firstLine = lines[0]!;
      const delimiter = firstLine.includes(";") ? ";" : ",";
      const headers = parseCsvLine(firstLine, delimiter).map((h) =>
        h.toLowerCase().replace(/[\s_-]/g, "")
      );

      const colIdx = (aliases: string[]) =>
        headers.findIndex((h) => aliases.includes(h));

      const iNik = colIdx(["nik", "nip", "id", "employeeid", "csdm"]);
      const iName = colIdx(["nama", "name", "namalengkap"]);
      const iPos = colIdx(["jabatan", "position", "posisi", "role"]);
      const iUnit = colIdx(["unitcode", "unit", "departemen", "dept"]);
      const iTl = colIdx(["teamleadernik", "teamleader", "tlnik", "tl"]);
      const iSpv = colIdx(["supervisornik", "supervisor", "spvnik", "spv"]);

      if (iNik < 0 || iName < 0) {
        throw new Error(
          "Header CSV wajib memiliki kolom 'NIK' dan 'Nama'. Unduh template CSV terlebih dahulu."
        );
      }

      const rows: Array<{
        nik: string;
        name: string;
        position?: string | null;
        unitCode?: string | null;
        teamLeaderNik?: string | null;
        supervisorNik?: string | null;
      }> = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]!, delimiter);
        const nik = (cols[iNik] ?? "").trim();
        const name = (cols[iName] ?? "").trim();
        if (!nik || !name) continue;
        rows.push({
          nik,
          name,
          position: iPos >= 0 ? cols[iPos] || null : null,
          unitCode: iUnit >= 0 ? cols[iUnit] || null : null,
          teamLeaderNik: iTl >= 0 ? cols[iTl] || null : null,
          supervisorNik: iSpv >= 0 ? cols[iSpv] || null : null,
        });
      }

      if (rows.length === 0) {
        throw new Error("Tidak ada baris valid dengan NIK dan Nama.");
      }

      const res = await fetch("/api/personnel/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error?.message || "Gagal mengimpor data anggota.");
      }

      toast.add({
        title: "Import anggota berhasil",
        description: json.message || `${rows.length} baris diproses.`,
        type: "success",
      });
      await refreshWorkspace();
    } catch (error) {
      toast.add({
        title: "Gagal import CSV anggota",
        description:
          error instanceof Error ? error.message : "Periksa format file CSV.",
        type: "error",
      });
    } finally {
      setImportingCsv(false);
    }
  }

  // Filtered personnel
  const filteredPersonnel = React.useMemo(() => {
    const q = peopleSearch.trim().toLowerCase();
    return data.personnel.filter((p) => {
      if (peopleUnitFilter !== "all" && String(p.unitId) !== peopleUnitFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.nik.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.position ?? "").toLowerCase().includes(q) ||
        (p.unit?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.personnel, peopleSearch, peopleUnitFilter]);

  const peoplePagination = usePagination(filteredPersonnel, 10);

  // Filtered history
  const filteredHistory = React.useMemo(() => {
    const q = histSearch.trim().toLowerCase();
    return data.cases.filter((c) => {
      if (histType !== "all" && c.type !== histType) return false;
      if (histStatus !== "all" && c.status !== histStatus) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.personnel.nik.toLowerCase().includes(q) ||
        c.personnel.name.toLowerCase().includes(q) ||
        c.errorCodeLabel.toLowerCase().includes(q) ||
        (c.kpi?.code ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.cases, histSearch, histType, histStatus]);

  const histPagination = usePagination(filteredHistory, 10);

  function handleExportHistoryCsv() {
    const header = [
      "Kode",
      "Tanggal Input",
      "Tanggal Kejadian",
      "NIK",
      "Nama",
      "Unit",
      "Sumber",
      "Jenis",
      "Kategori",
      "Kode Kesalahan",
      "KPI Terkait",
      "Periode KPI",
      "Sanksi",
      "Status",
      "Pemutihan",
      "Efektivitas",
      "Pembuat",
    ];
    const lines = filteredHistory.map((c) =>
      [
        c.code,
        c.createdAt.slice(0, 10),
        c.eventDate,
        c.personnel.nik,
        c.personnel.name,
        c.personnel.unitName,
        c.source,
        c.type,
        c.category,
        `${c.errorCode} - ${c.errorCodeLabel}`,
        c.kpi ? `${c.kpi.code} - ${c.kpi.metric}` : "ROG",
        c.periodLabel ?? "-",
        c.sanctionLabel ?? "-",
        statusChip(c.status).label,
        c.expiryDate ?? "-",
        effectivenessChip(c.effectiveness).label,
        c.createdByName,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "NSOC_PULSE_History_Pembinaan.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const ncCases = React.useMemo(
    () => data.cases.filter((c) => c.caseKind === "NC"),
    [data.cases]
  );

  const approvalCases = React.useMemo(
    () => data.cases.filter((c) => c.status === "WAIT_APPROVAL"),
    [data.cases]
  );

  const myCases = React.useMemo(
    () =>
      data.cases.filter(
        (c) =>
          data.actorNik &&
          c.personnel.nik === data.actorNik &&
          c.status !== "WAIT_TL" &&
          c.status !== "WAIT_APPROVAL"
      ),
    [data.cases, data.actorNik]
  );

  const peopleWithActiveSanctions = React.useMemo(
    () =>
      data.personnel
        .filter((p) => p.activeSanctions.length > 0)
        .sort((a, b) => b.activeSanctions.length - a.activeSanctions.length)
        .slice(0, 8),
    [data.personnel]
  );

  const needsNikWarning =
    !data.actorNik &&
    (data.actorRole === "personel" ||
      (["tl", "supervisor"].includes(data.actorRole) &&
        data.units.length === 0));

  return (
    <div className="flex flex-col gap-5">
      {/* Scope Info Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <Users
              aria-hidden="true"
              className="size-3.5 text-[var(--pulse-red-text)]"
            />
            <strong>Peran SDM:</strong> {coachingRoleLabel(data.actorRole)}
          </span>
          <span>
            <strong>Cakupan:</strong> {coachingScopeDescription(data.actorRole)}
          </span>
          <span>
            <strong>Anggota Tercatat:</strong>{" "}
            <span className="font-mono font-semibold text-foreground">
              {data.personnel.length}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.canManagePersonnel && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingPerson(null);
                setPersonDialogOpen(true);
              }}
            >
              <UserPlus aria-hidden="true" className="size-3.5" />
              Tambah Anggota
            </Button>
          )}
          {data.canCreateCoaching && (
            <Button
              type="button"
              size="sm"
              onClick={() => openCaseModal({ mode: "create" })}
            >
              <Plus aria-hidden="true" className="size-3.5" />
              Buat Pembinaan
            </Button>
          )}
        </div>
      </div>

      {needsNikWarning && (
        <div className="pulse-chip-warn flex items-start gap-2.5 rounded-xl border border-amber-500/30 px-4 py-3 text-xs font-medium">
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <span>
            Akun kamu belum memiliki <strong>NIK</strong> sehingga data
            tim/pribadi belum dapat ditampilkan. Minta Admin mengisi NIK pada
            menu <strong>Manajemen Pengguna</strong>.
          </span>
        </div>
      )}

      {/* Pill Tabs Navigation */}
      <div
        role="tablist"
        aria-label="Navigasi Pembinaan SDM"
        className="flex flex-wrap items-center gap-2"
      >
        {availableTabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary hover:text-[var(--pulse-red-text)]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--pulse-red)] text-white"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================= TAB: DATA ANGGOTA / PERSONEL ================= */}
      {activeTab === "people" && (
        <section className="pulse-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Data Anggota / Personel NSOC
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Input anggota secara manual atau import massal CSV agar siap
                ditautkan ke pembinaan SDM.
              </p>
            </div>

            {data.canManagePersonnel && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditingPerson(null);
                    setPersonDialogOpen(true);
                  }}
                >
                  <UserPlus aria-hidden="true" className="size-4" />
                  Tambah Anggota
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={importingCsv}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload aria-hidden="true" className="size-4" />
                  {importingCsv ? "Mengimpor..." : "Import CSV"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadPersonnelTemplate}
                >
                  <Download aria-hidden="true" className="size-4" />
                  Template CSV
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleImportPersonnelFile}
                />
              </div>
            )}
          </div>

          {/* Search + Unit Filter Toolbar */}
          <div className="flex flex-col gap-2 border-b border-border bg-muted/15 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-muted-foreground">
              Menampilkan{" "}
              <strong className="font-mono text-foreground">
                {filteredPersonnel.length}
              </strong>{" "}
              dari{" "}
              <strong className="font-mono text-foreground">
                {data.personnel.length}
              </strong>{" "}
              anggota
            </span>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={peopleSearch}
                  onChange={(e) => setPeopleSearch(e.target.value)}
                  placeholder="Cari NIK, nama, jabatan..."
                  className="h-9 pl-9 text-xs"
                />
              </div>

              <Select
                value={peopleUnitFilter}
                onValueChange={(v) => setPeopleUnitFilter(v ?? "all")}
              >
                <SelectTrigger className="h-9 w-full text-xs sm:w-52">
                  <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                    <Filter
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <SelectValue>
                      {peopleUnitFilter === "all"
                        ? "Semua Unit"
                        : data.units.find(
                            (u) => String(u.id) === peopleUnitFilter
                          )?.name ?? "Semua Unit"}
                    </SelectValue>
                  </span>
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="all">Semua Unit</SelectItem>
                  {data.units.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name} ({u.level})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filteredPersonnel.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <div className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
                <Users aria-hidden="true" className="size-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {data.personnel.length === 0
                    ? "Belum ada data anggota terdaftar"
                    : "Tidak ada anggota yang cocok dengan pencarian"}
                </p>
                <p className="max-w-md text-xs text-muted-foreground">
                  {data.personnel.length === 0
                    ? "Silakan klik 'Tambah Anggota' untuk menginput personel satu per satu, atau unduh 'Template CSV' lalu klik 'Import CSV' untuk memasukkan daftar anggota sekaligus."
                    : "Coba ubah kata kunci pencarian atau filter unit."}
                </p>
              </div>
              {data.canManagePersonnel && data.personnel.length === 0 && (
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEditingPerson(null);
                      setPersonDialogOpen(true);
                    }}
                  >
                    <UserPlus aria-hidden="true" className="size-4" />
                    Tambah Anggota Pertama
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadPersonnelTemplate}
                  >
                    <Download aria-hidden="true" className="size-4" />
                    Download Template CSV
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        NIK
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Nama &amp; Jabatan
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Unit Kerja
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Team Leader
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Supervisor
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Sanksi Aktif
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Terakhir Pembinaan
                      </TableHead>
                      <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Aksi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {peoplePagination.items.map((person) => (
                      <TableRow key={person.id}>
                        <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                          {person.nik}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-normal">
                          <div className="flex flex-col">
                            <span className="text-[13px] font-semibold text-foreground">
                              {person.name}
                              {!person.isActive && (
                                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  Nonaktif
                                </span>
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {person.position || "-"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-nowrap">
                          <span className="text-xs font-medium text-foreground">
                            {person.unit?.name ?? "-"}
                          </span>
                          {person.unit && (
                            <span className="ml-1.5 rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                              {person.unit.level}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                          {person.teamLeaderNik
                            ? leaderNameByNik.get(person.teamLeaderNik) ||
                              person.teamLeaderNik
                            : "-"}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                          {person.supervisorNik
                            ? leaderNameByNik.get(person.supervisorNik) ||
                              person.supervisorNik
                            : "-"}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-normal">
                          {person.activeSanctions.length > 0 ? (
                            <span className="pulse-chip-warn inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                              {person.activeSanctions.join(", ")}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Bersih
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateId(person.lastCoachingDate)}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {data.canCreateCoaching &&
                              person.isActive &&
                              person.nik !== data.actorNik && (
                                <Button
                                  type="button"
                                  size="xs"
                                  onClick={() =>
                                    openCaseModal({
                                      mode: "create",
                                      presetPersonnelId: person.id,
                                    })
                                  }
                                >
                                  Pembinaan
                                </Button>
                              )}
                            {data.canManagePersonnel && (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => {
                                  setEditingPerson(person);
                                  setPersonDialogOpen(true);
                                }}
                              >
                                <Pencil aria-hidden="true" className="size-3" />
                                Edit
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <TablePagination
                page={peoplePagination.page}
                pageSize={peoplePagination.pageSize}
                total={peoplePagination.total}
                totalPages={peoplePagination.totalPages}
                itemLabel="anggota"
                onPageChange={peoplePagination.setPage}
                onPageSizeChange={peoplePagination.setPageSize}
              />
            </>
          )}
        </section>
      )}

      {/* ================= TAB: DASHBOARD SDM ================= */}
      {activeTab === "dash" && (
        <div className="flex flex-col gap-5">
          {/* Row 1: Active sanctions by type */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Coaching / CFS",
                val: data.stats.activeCoaching,
                sub: "sanksi aktif",
              },
              {
                label: "Konseling",
                val: data.stats.activeKonseling,
                sub: "sanksi aktif",
              },
              { label: "BATL", val: data.stats.activeBatl, sub: "sanksi aktif" },
              {
                label: "SP1 - SP3",
                val: data.stats.activeSp,
                sub: "sanksi aktif",
              },
            ].map((tile) => (
              <div key={tile.label} className="pulse-card p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {tile.label}
                  </p>
                  <Users
                    aria-hidden="true"
                    className="size-4 text-[var(--pulse-red-text)]"
                  />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold text-foreground tabular-nums">
                  {tile.val}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{tile.sub}</p>
              </div>
            ))}
          </div>

          {/* Row 2: Workflow & Effectiveness KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="pulse-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Temuan Eksternal
                </p>
                <AlertTriangle
                  aria-hidden="true"
                  className="size-4 text-amber-500"
                />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-foreground tabular-nums">
                {data.stats.waitTl}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Menunggu validasi TL
              </p>
            </div>

            <div className="pulse-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  On Progress
                </p>
                <ClipboardList
                  aria-hidden="true"
                  className="size-4 text-destructive"
                />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-foreground tabular-nums">
                {data.stats.waitCommitment}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Menunggu komitmen · Persetujuan: {data.stats.waitApproval}
              </p>
            </div>

            <div className="pulse-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Cakupan Gap KPI
                </p>
                <Target aria-hidden="true" className="size-4 text-primary" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-foreground tabular-nums">
                {data.stats.coveragePct !== null
                  ? `${data.stats.coveragePct}%`
                  : "-"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.stats.coveredGaps} dari {data.stats.totalGaps} KPI di bawah
                target
              </p>
            </div>

            <div className="pulse-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Efektivitas Pembinaan
                </p>
                <TrendingUp
                  aria-hidden="true"
                  className="size-4 text-emerald-500"
                />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-foreground tabular-nums">
                {data.stats.effectivenessPct !== null
                  ? `${data.stats.effectivenessPct}%`
                  : "-"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                KPI membaik periode berikutnya (n={data.stats.effectivenessSample})
              </p>
            </div>
          </div>

          {/* Row 3: KPI <-> People Linkage & Active Sanctions */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="pulse-card overflow-hidden lg:col-span-7">
              <div className="border-b border-border p-5">
                <h3 className="text-[15px] font-semibold text-foreground">
                  Keterkaitan KPI &amp; Pembinaan SDM
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  KPI di bawah target pada periode terbaru dan status tindakan
                  pembinaannya.
                </p>
              </div>
              {data.kpiGaps.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                  <CheckCircle2
                    aria-hidden="true"
                    className="size-8 text-emerald-500"
                  />
                  <p className="text-sm text-muted-foreground">
                    Belum ada KPI di bawah target yang tercatat pada periode
                    terbaru.
                  </p>
                </div>
              ) : (
                <div className="max-h-[380px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="px-4 py-3 text-xs font-semibold uppercase">
                          KPI
                        </TableHead>
                        <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase">
                          Aktual
                        </TableHead>
                        <TableHead className="px-4 py-3 text-xs font-semibold uppercase">
                          Pembinaan
                        </TableHead>
                        <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase">
                          Aksi
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.kpiGaps.map((gap) => (
                        <TableRow key={`${gap.kpiDefinitionId}-${gap.periodId}`}>
                          <TableCell className="px-4 py-3 whitespace-normal">
                            <p className="text-xs font-semibold text-foreground">
                              {gap.metric}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              <span className="font-mono">{gap.code}</span> ·{" "}
                              {gap.unitName} · Target: {gap.target}
                            </p>
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right font-mono text-xs font-bold text-foreground whitespace-nowrap">
                            {gap.actualDisplay}
                          </TableCell>
                          <TableCell className="px-4 py-3 whitespace-nowrap">
                            {gap.casesCount > 0 ? (
                              <span className="pulse-chip-good rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                                Tertangani ({gap.casesCount})
                              </span>
                            ) : (
                              <span className="pulse-chip-bad rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                                Belum ada
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right whitespace-nowrap">
                            {data.canCreateCoaching && (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  openCaseModal({
                                    mode: "create",
                                    presetKpiDefinitionId: gap.kpiDefinitionId,
                                    presetPeriodId: gap.periodId,
                                  })
                                }
                              >
                                <Plus aria-hidden="true" className="size-3" />
                                Pembinaan
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            <div className="pulse-card flex flex-col p-5 lg:col-span-5">
              <h3 className="text-[15px] font-semibold text-foreground">
                Anggota dengan Sanksi Aktif
              </h3>
              <p className="mt-0.5 mb-4 text-xs text-muted-foreground">
                Daftar personel dalam masa berlaku pembinaan / pemutihan aktif.
              </p>

              {peopleWithActiveSanctions.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
                  <HeartHandshake
                    aria-hidden="true"
                    className="size-8 text-muted-foreground"
                  />
                  <p className="text-xs text-muted-foreground">
                    {data.personnel.length === 0
                      ? "Belum ada data anggota. Tambahkan anggota di tab Data Anggota."
                      : "Tidak ada anggota dengan sanksi aktif saat ini."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {peopleWithActiveSanctions.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">
                          {p.name}{" "}
                          <span className="font-mono font-normal text-muted-foreground">
                            ({p.nik})
                          </span>
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {p.unit?.name ?? "-"} · {p.activeSanctions.join(", ")}
                        </p>
                      </div>
                      {data.canCreateCoaching && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            openCaseModal({
                              mode: "create",
                              presetPersonnelId: p.id,
                            })
                          }
                        >
                          Tindak Lanjut
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Row 4: Monthly Trend Chart */}
          <div className="pulse-card p-5">
            <div className="mb-4">
              <h3 className="text-[15px] font-semibold text-foreground">
                Tren Pembinaan vs Indeks KPI NSOC
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Volume pembinaan bulanan per jenis terhadap rata-rata indeks KPI.
              </p>
            </div>
            <CoachingCharts data={data.monthlyTrend} />
          </div>
        </div>
      )}

      {/* ================= TAB: TEMUAN EKSTERNAL (NC) ================= */}
      {activeTab === "ext" && (
        <section className="pulse-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Pembinaan Eksternal (Temuan NC)
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Temuan dari QC / Telkomsel / NOC Manager yang menunggu validasi
                Team Leader ({data.stats.waitTl} menunggu).
              </p>
            </div>
            {data.canCreateNc && (
              <Button
                type="button"
                size="sm"
                onClick={() => openCaseModal({ mode: "nc" })}
              >
                <Plus aria-hidden="true" className="size-4" />
                Input Temuan (NC)
              </Button>
            )}
          </div>

          {ncCases.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              Belum ada temuan eksternal (NC) yang dicatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold uppercase">
                      Kode
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Kejadian
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Anggota
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Kategori &amp; KPI
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Sumber
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Status
                    </TableHead>
                    <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold uppercase">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ncCases.map((c) => {
                    const st = statusChip(c.status);
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs font-bold">
                          {c.code}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateId(c.eventDate)}
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <p className="text-xs font-semibold text-foreground">
                            {c.personnel.name}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {c.personnel.nik} · {c.personnel.unitName}
                          </p>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-normal">
                          <p className="text-xs text-foreground">
                            {c.errorCode} - {c.errorCodeLabel}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {c.kpi ? `${c.kpi.code} · ${c.periodLabel ?? ""}` : "ROG"}
                          </p>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs text-muted-foreground">
                          {c.createdByName}
                          <div className="text-[11px]">{c.source}</div>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`${st.cls} rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                          >
                            {st.label}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 pr-5 text-right whitespace-nowrap">
                          {c.status === "WAIT_TL" && data.canCreateCoaching ? (
                            <Button
                              type="button"
                              size="xs"
                              onClick={() =>
                                openCaseModal({
                                  mode: "validate",
                                  existingCase: c,
                                })
                              }
                            >
                              Validasi TL
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                openCaseModal({ mode: "view", existingCase: c })
                              }
                            >
                              Detail
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      )}

      {/* ================= TAB: PERSETUJUAN ================= */}
      {activeTab === "appr" && (
        <section className="pulse-card overflow-hidden">
          <div className="border-b border-border p-5">
            <h2 className="text-[15px] font-semibold text-foreground">
              Antrean Persetujuan Pembinaan
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              BATL &amp; SP1 disetujui oleh Supervisor / Koordinator · SP2 &amp;
              SP3 disetujui oleh Admin / HR.
            </p>
          </div>
          {approvalCases.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <FileCheck2
                aria-hidden="true"
                className="size-8 text-emerald-500"
              />
              <p className="text-sm text-muted-foreground">
                Tidak ada usulan pembinaan yang menunggu persetujuan.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold uppercase">
                      Kode
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Anggota
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Jenis
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Diusulkan Oleh
                    </TableHead>
                    <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                      Penyetuju
                    </TableHead>
                    <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold uppercase">
                      Aksi
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvalCases.map((c) => {
                    const canApproveRow =
                      data.actorRole === "admin" ||
                      (data.actorRole === "supervisor" &&
                        c.approverLevel === "SUPERVISOR");
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs font-bold">
                          {c.code}
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <p className="text-xs font-semibold text-foreground">
                            {c.personnel.name}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {c.personnel.nik} · {c.personnel.unitName}
                          </p>
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <span className="pulse-chip-bad rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                            {c.type}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs text-muted-foreground">
                          {c.proposedByName ?? c.createdByName}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-xs font-medium text-foreground">
                          {c.approverLevel === "ADMIN"
                            ? "Admin / HR"
                            : "Supervisor / Koordinator"}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 pr-5 text-right">
                          <Button
                            type="button"
                            size="xs"
                            variant={canApproveRow ? "default" : "outline"}
                            onClick={() =>
                              openCaseModal({
                                mode: canApproveRow ? "approve" : "view",
                                existingCase: c,
                              })
                            }
                          >
                            {canApproveRow ? "Review & Setujui" : "Detail"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      )}

      {/* ================= TAB: HISTORY PEMBINAAN ================= */}
      {activeTab === "hist" && (
        <section className="pulse-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                History Pembinaan SDM
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Total {filteredHistory.length} kasus pembinaan sesuai filter.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportHistoryCsv}
              disabled={filteredHistory.length === 0}
            >
              <Download aria-hidden="true" className="size-4" />
              Export CSV
            </Button>
          </div>

          <div className="flex flex-col gap-2 border-b border-border bg-muted/15 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={histSearch}
                onChange={(e) => setHistSearch(e.target.value)}
                placeholder="Cari kode, NIK, nama, KPI..."
                className="h-9 pl-9 text-xs"
              />
            </div>

            <Select
              value={histType}
              onValueChange={(v) => setHistType(v ?? "all")}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-44">
                <SelectValue>
                  {histType === "all" ? "Semua Jenis" : histType}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Semua Jenis</SelectItem>
                {COACHING_TYPES.map((t) => (
                  <SelectItem key={t.key} value={t.key}>
                    {t.key}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={histStatus}
              onValueChange={(v) => setHistStatus(v ?? "all")}
            >
              <SelectTrigger className="h-9 w-full text-xs sm:w-48">
                <SelectValue>
                  {histStatus === "all"
                    ? "Semua Status"
                    : statusChip(histStatus).label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="WAIT_TL">Waiting TL</SelectItem>
                <SelectItem value="WAIT_APPROVAL">
                  Menunggu Persetujuan
                </SelectItem>
                <SelectItem value="WAIT_COMMITMENT">
                  Menunggu Komitmen
                </SelectItem>
                <SelectItem value="CLOSED">Selesai</SelectItem>
                <SelectItem value="RECON">Recon</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              Belum ada riwayat pembinaan yang sesuai filter.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold uppercase">
                        Kode
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                        Kejadian
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                        Anggota
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                        KPI &amp; Kesalahan
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                        Sanksi
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                        Status
                      </TableHead>
                      <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                        Efektivitas
                      </TableHead>
                      <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold uppercase">
                        Aksi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {histPagination.items.map((c) => {
                      const st = statusChip(c.status);
                      const ef = effectivenessChip(c.effectiveness);
                      const canFillCommit =
                        c.status === "WAIT_COMMITMENT" &&
                        (data.canCreateCoaching ||
                          (data.actorNik && c.personnel.nik === data.actorNik));
                      return (
                        <TableRow key={c.id}>
                          <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs font-bold whitespace-nowrap">
                            {c.code}
                          </TableCell>
                          <TableCell className="px-4 py-3.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {formatDateId(c.eventDate)}
                          </TableCell>
                          <TableCell className="px-4 py-3.5">
                            <p className="text-xs font-semibold text-foreground">
                              {c.personnel.name}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {c.personnel.nik} · {c.personnel.unitName}
                            </p>
                          </TableCell>
                          <TableCell className="max-w-[260px] px-4 py-3.5 whitespace-normal">
                            <p className="text-xs text-foreground">
                              {c.errorCode} - {c.errorCodeLabel}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {c.kpi
                                ? `${c.kpi.code} · ${c.periodLabel ?? ""}`
                                : "ROG / Prosedur"}
                            </p>
                          </TableCell>
                          <TableCell className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                            {c.sanctionLabel ?? "-"}
                          </TableCell>
                          <TableCell className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`${st.cls} rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                            >
                              {st.label}
                            </span>
                          </TableCell>
                          <TableCell className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`${ef.cls} rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                            >
                              {ef.label}
                            </span>
                          </TableCell>
                          <TableCell className="px-4 py-3.5 pr-5 text-right whitespace-nowrap">
                            {canFillCommit ? (
                              <Button
                                type="button"
                                size="xs"
                                onClick={() =>
                                  openCaseModal({
                                    mode: "commit",
                                    existingCase: c,
                                  })
                                }
                              >
                                Isi Komitmen
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  openCaseModal({
                                    mode: "view",
                                    existingCase: c,
                                  })
                                }
                              >
                                Detail
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <TablePagination
                page={histPagination.page}
                pageSize={histPagination.pageSize}
                total={histPagination.total}
                totalPages={histPagination.totalPages}
                itemLabel="kasus"
                onPageChange={histPagination.setPage}
                onPageSizeChange={histPagination.setPageSize}
              />
            </>
          )}
        </section>
      )}

      {/* ================= TAB: PEMBINAAN SAYA ================= */}
      {activeTab === "mine" && (
        <div className="flex flex-col gap-5">
          {(() => {
            const activeMine = myCases.filter((c) => c.isActiveSanction);
            const latestExpiry = activeMine
              .map((c) => c.expiryDate)
              .filter((d): d is string => Boolean(d))
              .sort()
              .pop();
            const waitingCommit = myCases.filter(
              (c) => c.status === "WAIT_COMMITMENT"
            );

            return (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="pulse-hero rounded-[14px] p-5 text-white">
                    <p className="text-xs font-semibold text-white/85 uppercase">
                      Status Sanksi Aktif
                    </p>
                    <p className="mt-2 font-mono text-lg font-bold">
                      {activeMine.length > 0
                        ? activeMine.map((c) => c.sanctionLabel || c.type).join(", ")
                        : "Bersih"}
                    </p>
                  </div>
                  <div className="pulse-card p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      Tanggal Pemutihan
                    </p>
                    <p className="mt-2 font-mono text-xl font-bold text-foreground">
                      {formatDateId(latestExpiry)}
                    </p>
                  </div>
                  <div className="pulse-card p-5">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      Menunggu Komitmen Saya
                    </p>
                    <p className="mt-2 font-mono text-3xl font-bold text-foreground">
                      {waitingCommit.length}
                    </p>
                  </div>
                </div>

                <section className="pulse-card overflow-hidden">
                  <div className="border-b border-border p-5">
                    <h3 className="text-[15px] font-semibold text-foreground">
                      Riwayat Pembinaan Saya
                    </h3>
                  </div>
                  {myCases.length === 0 ? (
                    <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                      Tidak ada catatan pembinaan untuk akun kamu.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold uppercase">
                              Kode
                            </TableHead>
                            <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                              Tanggal
                            </TableHead>
                            <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                              Kesalahan
                            </TableHead>
                            <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                              Sanksi
                            </TableHead>
                            <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                              Status
                            </TableHead>
                            <TableHead className="px-4 py-3.5 pr-5 text-right text-xs font-semibold uppercase">
                              Aksi
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {myCases.map((c) => {
                            const st = statusChip(c.status);
                            return (
                              <TableRow key={c.id}>
                                <TableCell className="px-4 py-3.5 pl-5 font-mono text-xs font-bold">
                                  {c.code}
                                </TableCell>
                                <TableCell className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                                  {formatDateId(c.eventDate)}
                                </TableCell>
                                <TableCell className="px-4 py-3.5 text-xs text-foreground">
                                  {c.errorCode} - {c.errorCodeLabel}
                                </TableCell>
                                <TableCell className="px-4 py-3.5 font-mono text-xs">
                                  {c.sanctionLabel ?? "-"}
                                </TableCell>
                                <TableCell className="px-4 py-3.5">
                                  <span
                                    className={`${st.cls} rounded-full px-2.5 py-0.5 text-[11px] font-semibold`}
                                  >
                                    {st.label}
                                  </span>
                                </TableCell>
                                <TableCell className="px-4 py-3.5 pr-5 text-right">
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant={
                                      c.status === "WAIT_COMMITMENT"
                                        ? "default"
                                        : "outline"
                                    }
                                    onClick={() =>
                                      openCaseModal({
                                        mode:
                                          c.status === "WAIT_COMMITMENT"
                                            ? "commit"
                                            : "view",
                                        existingCase: c,
                                      })
                                    }
                                  >
                                    {c.status === "WAIT_COMMITMENT"
                                      ? "Isi Komitmen"
                                      : "Detail"}
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </section>
              </>
            );
          })()}
        </div>
      )}

      {/* ================= TAB: KODE KATEGORI ================= */}
      {activeTab === "code" && (
        <section className="pulse-card overflow-hidden">
          <div className="border-b border-border p-5">
            <h2 className="text-[15px] font-semibold text-foreground">
              Referensi Kode Kategori &amp; Masa Berlaku Sanksi
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Standar kode kesalahan BOLEN NSOC PULSE yang terpetakan ke metrik
              KPI operasional.
            </p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold uppercase">
                    Kode
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                    Deskripsi Kesalahan
                  </TableHead>
                  <TableHead className="px-4 py-3.5 pr-5 text-xs font-semibold uppercase">
                    Keterkaitan KPI
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {COACHING_ERROR_CODES.map((row) => (
                  <TableRow key={row.code}>
                    <TableCell className="px-4 py-3 pl-5 font-mono text-xs font-bold text-foreground">
                      {row.code}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-foreground">
                      {row.label}
                    </TableCell>
                    <TableCell className="px-4 py-3 pr-5 font-mono text-xs text-muted-foreground">
                      {row.kpiHint}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="grid grid-cols-1 gap-3 border-t border-border bg-muted/15 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {COACHING_TYPES.map((t) => (
              <div
                key={t.key}
                className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs"
              >
                <p className="font-semibold text-foreground">{t.label}</p>
                <p className="mt-0.5 text-muted-foreground">
                  Masa berlaku pemutihan: <strong>{t.months} bulan</strong>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ================= TAB: MATRIKS HAK AKSES ================= */}
      {activeTab === "rules" && (
        <section className="pulse-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-5">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">
                Matriks Hak Akses Pembinaan SDM
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Privilege bertingkat dari Agent, Team Leader, Supervisor, hingga
                Admin / HR.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-semibold text-foreground">
              <ShieldCheck aria-hidden="true" className="size-3.5 text-primary" />
              Peran kamu: {coachingRoleLabel(data.actorRole)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="px-4 py-3.5 pl-5 text-xs font-semibold uppercase">
                    Fitur
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                    Agent
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                    Team Leader
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                    Supervisor
                  </TableHead>
                  <TableHead className="px-4 py-3.5 text-xs font-semibold uppercase">
                    Admin / HR
                  </TableHead>
                  <TableHead className="px-4 py-3.5 pr-5 text-xs font-semibold uppercase">
                    QC / Eksternal
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {COACHING_ACCESS_MATRIX.map((row) => (
                  <TableRow key={row.feature}>
                    <TableCell className="px-4 py-3 pl-5 text-xs font-semibold text-foreground">
                      {row.feature}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                      {row.personel}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                      {row.tl}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                      {row.supervisor}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-foreground">
                      {row.admin}
                    </TableCell>
                    <TableCell className="px-4 py-3 pr-5 text-xs text-muted-foreground">
                      {row.qc}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {/* Dialogs */}
      <PersonnelFormDialog
        open={personDialogOpen}
        onOpenChange={setPersonDialogOpen}
        editing={editingPerson}
        units={data.units}
        leaders={data.leaders}
        actorRole={data.actorRole}
        actorNik={data.actorNik}
        canDelete={data.canDeletePersonnel}
        onSaved={refreshWorkspace}
      />

      <CoachingCaseDialog
        open={caseDialogOpen}
        onOpenChange={setCaseDialogOpen}
        context={caseContext}
        actorRole={data.actorRole}
        actorName={data.actorName}
        actorNik={data.actorNik}
        personnel={data.personnel}
        kpis={data.kpis}
        periods={data.periods}
        onSaved={refreshWorkspace}
      />
    </div>
  );
}
